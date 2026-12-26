import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthRequest } from '../auth/auth.middleware';
import { runAgent } from '../agent/runAgent';
import { createError } from '../utils/errors';
import { Conversation } from '../db/Conversation';
import mongoose from 'mongoose';

const router = Router();

// SSE streaming endpoint
router.post('/stream', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { conversationId, messageText, channel, voiceReply } = req.body;
    const userId = req.userId!;

    if (!messageText) {
      throw createError(400, 'messageText is required');
    }

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      const newConversation = await Conversation.create({
        userId,
        state: 'ONBOARDING',
        channel: channel || 'web',
      });
      convId = newConversation._id.toString();
    } else {
      // Verify ownership if conversationId is provided
      const conversation = await Conversation.findById(convId);
      if (!conversation) {
        throw createError(404, 'Conversation not found');
      }
      if (conversation.userId.toString() !== userId) {
        throw createError(403, 'Access denied: You can only access your own conversations');
      }
    }

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: 'connected', conversationId: convId })}\n\n`);

    // Send typing indicator
    res.write(`data: ${JSON.stringify({ type: 'typing', status: true })}\n\n`);

    try {
      // Run agent
      console.log(`[Chat Stream] Running agent for user ${userId}, conversation ${convId}`);
      let response;
      try {
        response = await runAgent(
          userId,
          convId,
          messageText,
          channel || 'web'
        );
        console.log(`[Chat Stream] Agent response received, text length: ${response.text.length}`);
      } catch (agentError) {
        console.error('[Chat Stream] Agent error:', agentError);
        // Send typing complete
        res.write(`data: ${JSON.stringify({ type: 'typing', status: false })}\n\n`);
        // Send error
        res.write(`data: ${JSON.stringify({ 
          type: 'error', 
          error: agentError instanceof Error ? agentError.message : 'Failed to process message. Please try again.'
        })}\n\n`);
        res.end();
        return;
      }

      // Send typing complete
      res.write(`data: ${JSON.stringify({ type: 'typing', status: false })}\n\n`);

      // Stream the response text word by word (send only NEW text in each chunk)
      // Frontend should APPEND each chunk, not replace
      const fullText = response.text;
      const words = fullText.split(' ');
      
      for (let i = 0; i < words.length; i++) {
        // Send only the new word (with space if not first word)
        const chunk = i === 0 ? words[i] : ' ' + words[i];
        const isComplete = i === words.length - 1;
        
        res.write(`data: ${JSON.stringify({ 
          type: 'chunk', 
          text: chunk, // Send only the new chunk to append
          isComplete: isComplete
        })}\n\n`);
        
        // Small delay to simulate streaming
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      // Generate audio if voiceReply is requested
      let audioUrl: string | undefined;
      if (voiceReply) {
        try {
          console.log(`[Chat Stream] Generating TTS for text: "${response.text.substring(0, 50)}..."`);
          const { generateTTS } = await import('../integrations/elevenlabs');
          audioUrl = await generateTTS(response.text);
          console.log(`[Chat Stream] TTS generated successfully, audioUrl length: ${audioUrl?.length || 0}`);
        } catch (error) {
          console.error('[Chat Stream] TTS generation error:', error);
          // Continue without audio if TTS fails
        }
      } else {
        console.log('[Chat Stream] voiceReply is false, skipping TTS generation');
      }

      // Extract clinic and slot data from tool calls for frontend
      let clinics: any[] | undefined;
      let slots: any[] | undefined;
      
      if (response.toolCalls) {
        console.log(`[Chat Stream] Found ${response.toolCalls.length} tool calls`);
        console.log(`[Chat Stream] Tool call names:`, response.toolCalls.map(tc => tc.name));
        // Find search_clinics tool call result
        const clinicSearchCall = response.toolCalls.find(tc => tc.name === 'search_clinics');
        if (clinicSearchCall) {
          console.log(`[Chat Stream] Found search_clinics tool call, result type:`, typeof clinicSearchCall.result, 'isArray:', Array.isArray(clinicSearchCall.result));
          if (Array.isArray(clinicSearchCall.result)) {
            clinics = clinicSearchCall.result;
            console.log(`[Chat Stream] Extracted ${clinics.length} clinics`);
          } else {
            console.warn(`[Chat Stream] search_clinics result is not an array:`, clinicSearchCall.result);
          }
        } else {
          console.log(`[Chat Stream] No search_clinics tool call found`);
        }
        
        // Find get_availability tool call result
        const availabilityCall = response.toolCalls.find(tc => tc.name === 'get_availability');
        if (availabilityCall && Array.isArray(availabilityCall.result)) {
          slots = availabilityCall.result.map((slot: any) => ({
            startTime: slot.startTime instanceof Date ? slot.startTime.toISOString() : slot.startTime,
            endTime: slot.endTime instanceof Date ? slot.endTime.toISOString() : slot.endTime,
            available: slot.available,
          }));
        }
      } else {
        console.log(`[Chat Stream] No toolCalls in response`);
      }

      // Send final complete message (don't include assistantText to avoid clearing)
      // Frontend should already have the full text from the last chunk
      res.write(`data: ${JSON.stringify({ 
        type: 'complete',
        conversationId: convId,
        assistantText: response.text, // Include full text for verification
        state: response.state,
        uiHints: response.uiHints,
        clinics, // Include clinic data for UI
        slots, // Include slot data for UI
        toolCalls: response.toolCalls, // Include toolCalls for frontend fallback
        audioUrl,
        chatClosed: response.state === 'CONFIRMED' // Close chat when appointment is confirmed
      })}\n\n`);

    } catch (error) {
      console.error('[Chat Stream] Inner catch error:', error);
      // Send typing complete if not already sent
      try {
        res.write(`data: ${JSON.stringify({ type: 'typing', status: false })}\n\n`);
      } catch (e) {
        // Ignore if already closed
      }
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        error: error instanceof Error ? error.message : 'Unknown error occurred. Please try again.'
      })}\n\n`);
    }

    // End the stream
    res.end();
    } catch (error) {
      console.error('Chat stream error:', error);
      // If headers already sent, try to send error via SSE
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ 
          type: 'error', 
          error: error instanceof Error ? error.message : 'Unknown error'
        })}\n\n`);
        res.end();
      } else {
        // Send error response before calling next
        res.status(500).json({
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
});

router.post('/send', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { conversationId, messageText, channel, voiceReply } = req.body;
    const userId = req.userId!;

    if (!messageText) {
      throw createError(400, 'messageText is required');
    }

    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      const newConversation = await Conversation.create({
        userId,
        state: 'ONBOARDING',
        channel: channel || 'web',
        messages: [], // Initialize empty messages array
      });
      convId = newConversation._id.toString();
    } else {
      // Verify ownership if conversationId is provided
      const conversation = await Conversation.findById(convId);
      if (!conversation) {
        throw createError(404, 'Conversation not found');
      }
      if (conversation.userId.toString() !== userId) {
        throw createError(403, 'Access denied: You can only access your own conversations');
      }
    }

    // Run agent
    const response = await runAgent(
      userId,
      convId,
      messageText,
      channel || 'web'
    );

    // Generate audio if voiceReply is requested
    let audioUrl: string | undefined;
    if (voiceReply) {
      try {
        console.log(`[Chat Send] Generating TTS for text: "${response.text.substring(0, 50)}..."`);
        const { generateTTS } = await import('../integrations/elevenlabs');
        audioUrl = await generateTTS(response.text);
        console.log(`[Chat Send] TTS generated successfully, audioUrl length: ${audioUrl?.length || 0}`);
      } catch (error) {
        console.error('[Chat Send] TTS generation error:', error);
        // Continue without audio if TTS fails
      }
    } else {
      console.log('[Chat Send] voiceReply is false, skipping TTS generation');
    }

    // Extract clinic and slot data from tool calls for frontend
    let clinics: any[] | undefined;
    let slots: any[] | undefined;
    
    if (response.toolCalls) {
      console.log(`[Chat Send] Found ${response.toolCalls.length} tool calls`);
      // Find search_clinics tool call result
      const clinicSearchCall = response.toolCalls.find(tc => tc.name === 'search_clinics');
      if (clinicSearchCall) {
        console.log(`[Chat Send] Found search_clinics tool call, result type:`, typeof clinicSearchCall.result, 'isArray:', Array.isArray(clinicSearchCall.result));
        if (Array.isArray(clinicSearchCall.result)) {
          clinics = clinicSearchCall.result;
          console.log(`[Chat Send] Extracted ${clinics.length} clinics`);
        } else {
          console.warn(`[Chat Send] search_clinics result is not an array:`, clinicSearchCall.result);
        }
      } else {
        console.log(`[Chat Send] No search_clinics tool call found`);
      }
      
      // Find get_availability tool call result
      const availabilityCall = response.toolCalls.find(tc => tc.name === 'get_availability');
      if (availabilityCall && Array.isArray(availabilityCall.result)) {
        slots = availabilityCall.result.map((slot: any) => ({
          startTime: slot.startTime instanceof Date ? slot.startTime.toISOString() : slot.startTime,
          endTime: slot.endTime instanceof Date ? slot.endTime.toISOString() : slot.endTime,
          available: slot.available,
        }));
      }
    } else {
      console.log(`[Chat Send] No toolCalls in response`);
    }

    res.json({
      conversationId: convId,
      assistantText: response.text,
      state: response.state,
      uiHints: response.uiHints,
      clinics, // Include clinic data for UI
      slots, // Include slot data for UI
      toolCalls: response.toolCalls, // Include toolCalls for frontend fallback
      audioUrl,
      chatClosed: response.state === 'CONFIRMED', // Close chat when appointment is confirmed
    });
  } catch (error) {
    next(error);
  }
});

// Get all messages for a conversation with security check
router.get('/:conversationId/messages', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { conversationId } = req.params;
    const userId = req.userId!;

    // Validate conversationId format
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw createError(400, 'Invalid conversation ID');
    }

    // Find conversation and verify ownership
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw createError(404, 'Conversation not found');
    }

    // Security check: ensure user owns this conversation
    if (conversation.userId.toString() !== userId) {
      throw createError(403, 'Access denied: You can only access your own conversations');
    }

    // Get all messages from conversation.messages array, sorted by creation date
    const messages = (conversation.messages || []).sort((a, b) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    res.json({
      success: true,
      conversationId: conversation._id.toString(),
      messages: messages.map((msg, index) => ({
        id: `${conversation._id.toString()}-${index}`, // Generate ID from conversation ID and index
        role: msg.role,
        content: msg.text,
        timestamp: msg.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Create a new conversation (without sending a message)
router.post('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { channel } = req.body;

    // Create new conversation with empty messages array
    const newConversation = await Conversation.create({
      userId,
      state: 'ONBOARDING',
      channel: channel || 'web',
      messages: [], // Initialize empty messages array
    });

    // Ensure messages array exists (in case schema doesn't default it)
    if (!newConversation.messages) {
      newConversation.messages = [];
      await newConversation.save();
    }

    res.json({
      success: true,
      conversation: {
        id: newConversation._id.toString(),
        state: newConversation.state,
        channel: newConversation.channel,
        createdAt: newConversation.createdAt,
        updatedAt: newConversation.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get all conversations for the authenticated user
router.get('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;

    // Get all conversations for this user, sorted by most recent
    const conversations = await Conversation.find({ userId })
      .sort({ updatedAt: -1 })
      .lean();

    // Get message count and last message for each conversation from messages array
    const conversationsWithDetails = conversations.map((conv) => {
      const messages = conv.messages || [];
      const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;

      return {
        id: conv._id.toString(),
        state: conv.state,
        channel: conv.channel,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        lastMessage: lastMessage
          ? {
              text: lastMessage.text.substring(0, 100), // Preview
              role: lastMessage.role,
              timestamp: lastMessage.createdAt,
            }
          : null,
        messageCount: messages.length,
      };
    });

    res.json({
      success: true,
      conversations: conversationsWithDetails,
    });
  } catch (error) {
    next(error);
  }
});

// Get conversation details with security check
router.get('/:conversationId', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { conversationId } = req.params;
    const userId = req.userId!;

    // Validate conversationId format
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw createError(400, 'Invalid conversation ID');
    }

    // Find conversation and verify ownership
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw createError(404, 'Conversation not found');
    }

    // Security check: ensure user owns this conversation
    if (conversation.userId.toString() !== userId) {
      throw createError(403, 'Access denied: You can only access your own conversations');
    }

    res.json({
      success: true,
      conversation: {
        id: conversation._id.toString(),
        state: conversation.state,
        channel: conversation.channel,
        context: conversation.context,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Security middleware to verify conversation ownership
export const verifyConversationOwnership = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
  conversationId: string
): Promise<void> => {
  try {
    const userId = req.userId!;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw createError(400, 'Invalid conversation ID');
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw createError(404, 'Conversation not found');
    }

    if (conversation.userId.toString() !== userId) {
      throw createError(403, 'Access denied: You can only access your own conversations');
    }

    // Attach conversation to request for use in route handlers
    (req as any).conversation = conversation;
    next();
  } catch (error) {
    next(error);
  }
};

export default router;
