import { Conversation, ConversationState } from '../db/Conversation';
import { Message } from '../db/Message';
import { Profile } from '../db/Profile';
import { getOpenRouterClient, OpenRouterMessage } from '../integrations/openrouter';
import { getSystemPrompt } from './prompt';
import { StateMachine } from './stateMachine';
import { checkRedFlags, getSafetyMessage } from '../utils/safety';
import { tools, executeTool } from './tools';

export interface AgentResponse {
  text: string;
  state: ConversationState;
  uiHints: string[];
  toolCalls?: Array<{
    name: string;
    args: any;
    result: any;
  }>;
}

export const runAgent = async (
  userId: string,
  conversationId: string,
  userMessage: string,
  channel: 'web' | 'voice' = 'web'
): Promise<AgentResponse> => {
  // Load conversation
  let conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    // Create new conversation
    conversation = await Conversation.create({
      userId,
      state: 'ONBOARDING',
      channel,
    });
  } else {
    // Clean up any existing undefined values in context when loading
    // Convert to plain object to check for undefined values
    const contextObj = conversation.context ? conversation.toObject().context : null;
    if (contextObj) {
      const cleanedContext: any = {};
      if (contextObj.intakeData !== undefined && contextObj.intakeData !== null) {
        cleanedContext.intakeData = contextObj.intakeData;
      }
      if (contextObj.location !== undefined && contextObj.location !== null && typeof contextObj.location === 'object') {
        cleanedContext.location = contextObj.location;
      }
      if (contextObj.selectedClinicId !== undefined && contextObj.selectedClinicId !== null) {
        cleanedContext.selectedClinicId = contextObj.selectedClinicId;
      }
      if (contextObj.selectedSlot !== undefined && contextObj.selectedSlot !== null && typeof contextObj.selectedSlot === 'object') {
        cleanedContext.selectedSlot = contextObj.selectedSlot;
      }
      // Set cleaned context or undefined
      if (Object.keys(cleanedContext).length > 0) {
        conversation.context = cleanedContext;
      } else {
        conversation.context = undefined;
      }
    }
  }

  // Check for red flags first
  const hasRedFlags = checkRedFlags(userMessage);
  if (hasRedFlags) {
    conversation.state = 'SAFETY_URGENT';
    await conversation.save();

    return {
      text: getSafetyMessage(),
      state: 'SAFETY_URGENT',
      uiHints: StateMachine.getUIHints('SAFETY_URGENT'),
    };
  }

  // Save user message
  await Message.create({
    conversationId: conversation._id,
    role: 'user',
    text: userMessage,
  });

  // Load recent messages (last 10)
  const recentMessages = await Message.find({
    conversationId: conversation._id,
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  // Reverse to chronological order
  recentMessages.reverse();

  // Load memory summary
  const profile = await Profile.findOne({ userId });
  const memorySummary = profile?.memorySummary;

  // Check if user wants to book an appointment (before AI processes)
  const wantsAppointment = /(want|need|book|schedule|appointment|see.*doctor|visit|make.*appointment)/i.test(userMessage);
  if (wantsAppointment && (conversation.state === 'INTAKE' || conversation.state === 'TRIAGE')) {
    // User explicitly wants to book - transition directly to RECOMMEND_APPOINTMENT
    if (StateMachine.validateTransition(conversation.state, 'RECOMMEND_APPOINTMENT')) {
      conversation.state = 'RECOMMEND_APPOINTMENT';
      // Reload conversation to get updated state
      conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        throw new Error('Conversation not found after state update');
      }
    }
  }

  // Build conversation history for OpenRouter
  const openRouterMessages: OpenRouterMessage[] = recentMessages.map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'assistant',
    content: msg.text,
  }));

  // Get system prompt
  const systemPrompt = getSystemPrompt(conversation.state, memorySummary);

  // Prepare tools for OpenRouter
  const toolDefinitions = tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));

  // Call OpenRouter (using Gemini model)
  const openRouterClient = getOpenRouterClient();
  const openRouterResponse = await openRouterClient.chatWithFunctionCalling(
    openRouterMessages,
    toolDefinitions,
    systemPrompt
  );

  let assistantText = openRouterResponse.text;
  let toolCalls: Array<{ name: string; args: any; result: any }> = [];
  let nextState = conversation.state;

  // Execute tool calls if any
  if (openRouterResponse.functionCall) {
    const { name, args } = openRouterResponse.functionCall;

    try {
      // Special handling for userId injection
      const toolArgs = { ...args };
      if (name === 'create_appointment' || name === 'update_memory') {
        toolArgs.userId = userId;
      }

      const toolResult = await executeTool(name, toolArgs);
      toolCalls.push({
        name,
        args: toolArgs,
        result: toolResult,
      });

      // Update conversation context based on tool results
      // Only update context with defined values, never set undefined
      if (name === 'resolve_location' && toolResult.lat && toolResult.lng) {
        conversation.context = {
          ...(conversation.context || {}),
          location: {
            lat: toolResult.lat,
            lng: toolResult.lng,
            ...(toolResult.postalCode && { postalCode: toolResult.postalCode }),
          },
        };
        nextState = StateMachine.getNextState(conversation.state, 'location_provided', false);
        
        // Automatically trigger search_clinics after location is resolved
        console.log('[runAgent] Location resolved, automatically calling search_clinics');
        try {
          const clinicsResult = await executeTool('search_clinics', {
            lat: toolResult.lat,
            lng: toolResult.lng,
            radius: 5000,
          });
          
          toolCalls.push({
            name: 'search_clinics',
            args: { lat: toolResult.lat, lng: toolResult.lng, radius: 5000 },
            result: clinicsResult,
          });
          
          // Update state and context based on clinic search results
          if (Array.isArray(clinicsResult) && clinicsResult.length > 0) {
            if (clinicsResult.length === 1) {
              conversation.context = {
                ...(conversation.context || {}),
                selectedClinicId: clinicsResult[0].id || clinicsResult[0].placeId,
              };
            }
            // Transition to SHOW_CLINICS state
            nextState = 'SHOW_CLINICS';
            console.log(`[runAgent] Found ${clinicsResult.length} clinics, transitioning to SHOW_CLINICS`);
          }
        } catch (searchError) {
          console.error('[runAgent] Error automatically searching clinics:', searchError);
          // Continue even if clinic search fails
        }
      } else if (name === 'search_clinics') {
        // When clinics are found, ensure we're in SHOW_CLINICS state to display them
        if (Array.isArray(toolResult) && toolResult.length > 0) {
          // Store first clinic as selected if only one, or let user choose
          if (toolResult.length === 1) {
            conversation.context = {
              ...(conversation.context || {}),
              selectedClinicId: toolResult[0].id || toolResult[0].placeId,
            };
            // Even with one clinic, show it first before auto-advancing
            // User can still select it explicitly
          }
          // Transition to SHOW_CLINICS state to display clinics
          // This ensures CLINIC_LIST UI hint is set
          if (conversation.state === 'GET_LOCATION') {
            // If we're in GET_LOCATION, transition to SHOW_CLINICS via location_provided
            nextState = StateMachine.getNextState(conversation.state, 'location_provided', false);
          } else if (conversation.state !== 'SHOW_CLINICS') {
            // For other states (like RECOMMEND_APPOINTMENT), transition to SHOW_CLINICS
            nextState = 'SHOW_CLINICS';
          } else {
            // Already in SHOW_CLINICS, stay there
            nextState = 'SHOW_CLINICS';
          }
        } else {
          // No clinics found - stay in current state
          console.warn('[runAgent] search_clinics returned no results');
          nextState = conversation.state;
        }
      } else if (name === 'get_availability' && Array.isArray(toolResult) && toolResult.length > 0) {
        // Store first slot if only one, or let user choose
        if (toolResult.length === 1) {
          conversation.context = {
            ...(conversation.context || {}),
            selectedSlot: {
              startTime: new Date(toolResult[0].startTime),
              endTime: new Date(toolResult[0].endTime),
            },
          };
        }
        nextState = StateMachine.getNextState(conversation.state, 'slot_selected', false);
      } else if (name === 'create_appointment') {
        nextState = StateMachine.getNextState(conversation.state, 'confirmed', false);
        assistantText = toolResult.confirmation || assistantText;
      } else if (name === 'extract_intake') {
        conversation.context = {
          ...(conversation.context || {}),
          intakeData: toolResult,
        };
        nextState = StateMachine.getNextState(conversation.state, 'complete_intake', false);
      } else if (name === 'triage') {
        if (toolResult.appointmentRecommended) {
          nextState = StateMachine.getNextState(conversation.state, 'recommend_appointment', false);
        } else {
          nextState = StateMachine.getNextState(conversation.state, 'need_more_info', false);
        }
      }

      // Get follow-up response from OpenRouter with tool results
      const followUpMessages: OpenRouterMessage[] = [
        ...openRouterMessages,
        {
          role: 'assistant',
          content: assistantText,
        },
        {
          role: 'user',
          content: `Tool ${name} returned: ${JSON.stringify(toolResult)}`,
        },
      ];

      const followUpResponse = await getOpenRouterClient().chatWithFunctionCalling(
        followUpMessages,
        toolDefinitions,
        systemPrompt
      );

      assistantText = followUpResponse.text;
    } catch (error) {
      console.error('Tool execution error:', error);
      assistantText += `\n\nI encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`;
    }
  }

  // Validate state transition
  if (!StateMachine.validateTransition(conversation.state, nextState)) {
    console.warn(`Invalid state transition: ${conversation.state} -> ${nextState}`);
    nextState = conversation.state; // Keep current state
  }

  // Update conversation state
  conversation.state = nextState;
  
  // Clean up context to remove undefined values before saving
  // This is critical - Mongoose can't save undefined values in nested objects
  // Convert to plain object first to properly check for undefined
  const currentContext = conversation.context ? (conversation.toObject ? conversation.toObject().context : conversation.context) : null;
  
  if (currentContext) {
    const cleanedContext: any = {};
    
    // Only include defined, non-null values
    if (currentContext.intakeData !== undefined && currentContext.intakeData !== null) {
      cleanedContext.intakeData = currentContext.intakeData;
    }
    if (currentContext.location !== undefined && currentContext.location !== null && typeof currentContext.location === 'object') {
      cleanedContext.location = currentContext.location;
    }
    if (currentContext.selectedClinicId !== undefined && currentContext.selectedClinicId !== null) {
      cleanedContext.selectedClinicId = currentContext.selectedClinicId;
    }
    if (currentContext.selectedSlot !== undefined && currentContext.selectedSlot !== null && typeof currentContext.selectedSlot === 'object') {
      cleanedContext.selectedSlot = currentContext.selectedSlot;
    }
    
    // Set context to cleaned version or undefined if empty
    if (Object.keys(cleanedContext).length > 0) {
      conversation.context = cleanedContext;
    } else {
      conversation.context = undefined;
    }
  } else {
    conversation.context = undefined;
  }
  
  // Mark context as modified
  conversation.markModified('context');
  
  // Use updateOne with $unset to remove undefined fields if needed
  try {
    await conversation.save();
  } catch (saveError: any) {
    // If save fails due to undefined values, try to unset them explicitly
    if (saveError.name === 'ValidationError' && saveError.errors) {
      const updateData: any = { state: nextState };
      const unsetData: any = {};
      
      // Check which fields have undefined errors
      if (saveError.errors['context.location']) {
        unsetData['context.location'] = '';
      }
      if (saveError.errors['context.selectedSlot']) {
        unsetData['context.selectedSlot'] = '';
      }
      
      if (Object.keys(unsetData).length > 0) {
        await Conversation.updateOne(
          { _id: conversation._id },
          { $set: updateData, $unset: unsetData }
        );
      } else {
        throw saveError;
      }
    } else {
      throw saveError;
    }
  }

  // Save assistant message
  await Message.create({
    conversationId: conversation._id,
    role: 'assistant',
    text: assistantText,
    extracted: toolCalls.length > 0 ? { toolCalls } : undefined,
  });

  // Get UI hints for current state
  const uiHints = StateMachine.getUIHints(nextState);

  return {
    text: assistantText,
    state: nextState,
    uiHints,
    toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
  };
};
