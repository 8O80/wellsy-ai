import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { runAgent } from '../agent/runAgent';
import { Conversation } from '../db/Conversation';
import { User } from '../db/User';
import { Profile } from '../db/Profile';
import { 
  generateGreetingTwiML, 
  generateResponseTwiML, 
  generateListeningTwiML,
  generateEndCallTwiML,
  generateNameConfirmationTwiML,
  getTwilioPhoneNumber
} from '../integrations/twilio';
import { generateTTS } from '../integrations/elevenlabs';
import { createError } from '../utils/errors';
import { hashPassword } from '../auth/auth.service';

const router = Router();

// Store active phone conversations in memory (in production, use Redis)
const phoneConversations = new Map<string, {
  conversationId: string;
  userId: string;
  phoneNumber: string;
  userName?: string; // Store name during call
  nameCollected?: boolean; // Track if name has been collected
}>();

// Store generated audio temporarily (in production, use Redis or file storage)
// Key: conversationId, Value: base64 audio data URL
const audioCache = new Map<string, string>();

/**
 * Get or create a user for phone calls
 * This creates a "guest" user if one doesn't exist for this phone number
 */
const getOrCreatePhoneUser = async (phoneNumber: string): Promise<string> => {
  // First, try to find a user by phone number in Profile
  const profile = await Profile.findOne({ phoneNumber });
  if (profile && profile.userId) {
    // userId is already an ObjectId, just convert to string
    return profile.userId.toString();
  }

  // If no user found, create a guest user
  // Use phone number as email (with @guest.wellsy domain)
  const phoneDigits = phoneNumber.replace(/\D/g, '');
  const guestEmail = `phone_${phoneDigits}@guest.wellsy`;
  
  // Check if guest user already exists
  let user = await User.findOne({ email: guestEmail });
  
  if (!user) {
    // Create guest user with dummy password (won't be used for login)
    const passwordHash = await hashPassword(`guest_${phoneNumber}_${Date.now()}`);
    
    // Generate patient ID (similar to auth.service.ts)
    let patientId: string;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 100;
    
    while (!isUnique && attempts < maxAttempts) {
      // Generate random 5-digit number starting from 00434
      const randomNum = Math.floor(Math.random() * (99999 - 434 + 1)) + 434;
      const paddedNum = randomNum.toString().padStart(5, '0');
      patientId = `#CR-${paddedNum}`;
      
      // Check if patient ID is unique
      const existing = await User.findOne({ patientId });
      if (!existing) {
        isUnique = true;
      }
      attempts++;
    }
    
    if (!isUnique) {
      // Fallback: use timestamp-based ID
      const timestamp = Date.now().toString().slice(-5);
      const num = parseInt(timestamp);
      const fallbackNum = num < 434 ? 434 + Math.floor(Math.random() * 100) : num;
      const paddedNum = fallbackNum.toString().padStart(5, '0');
      patientId = `#CR-${paddedNum}`;
    }
    
    user = await User.create({
      email: guestEmail,
      passwordHash,
      patientId: patientId!,
    });
    
    // Create profile for guest user
    await Profile.create({
      userId: user._id,
      phoneNumber,
    });
  }
  
  return user._id.toString();
};

/**
 * Webhook endpoint for incoming Twilio calls
 * This is called when someone calls your Twilio number
 */
router.post('/incoming', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const from = req.body.From; // Caller's phone number
    const callSid = req.body.CallSid; // Unique call ID
    
    console.log(`[Phone] Incoming call from ${from}, CallSid: ${callSid}`);
    
    // Get or create a user for this phone number
    const userId = await getOrCreatePhoneUser(from);
    console.log(`[Phone] Using userId: ${userId} for phone: ${from}`);
    
    const conversation = await Conversation.create({
      userId: new mongoose.Types.ObjectId(userId),
      state: 'ONBOARDING',
      channel: 'voice',
      messages: [],
    });
    
    // Store conversation mapping
    phoneConversations.set(callSid, {
      conversationId: conversation._id.toString(),
      userId,
      phoneNumber: from,
    });
    
    // Return TwiML for greeting
    const twiml = generateGreetingTwiML();
    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('[Phone] Error handling incoming call:', error);
    next(error);
  }
});

/**
 * Webhook endpoint for gathering user speech input
 * Twilio calls this after the user speaks
 */
router.post('/gather', async (req: Request, res: Response, next: NextFunction) => {
  // Always set content type to XML for Twilio
  res.type('text/xml');
  
  try {
    const callSid = req.body.CallSid;
    const speechResult = req.body.SpeechResult; // User's transcribed speech
    const confidence = req.body.Confidence;
    
    console.log(`[Phone] Gather result - CallSid: ${callSid}, Speech: "${speechResult}", Confidence: ${confidence}`);
    
    const callData = phoneConversations.get(callSid);
    if (!callData) {
      console.error(`[Phone] No conversation found for CallSid: ${callSid}`);
      const twiml = generateEndCallTwiML("Sorry, there was an error. Please call again.");
      return res.send(twiml);
    }
    
    const { conversationId, userId } = callData;
    
    // If no speech detected, ask again
    if (!speechResult || speechResult.trim().length === 0) {
      console.log('[Phone] No speech detected, asking again');
      const twiml = generateListeningTwiML();
      return res.send(twiml);
    }
    
    // Step 1: If name hasn't been collected yet, extract and store name
    if (!callData.nameCollected) {
      try {
        // Extract name from speech (simple extraction - take first word or first few words)
        const nameMatch = speechResult.trim().match(/^(?:my name is|i'm|i am|this is|call me)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)/i);
        const extractedName = nameMatch ? nameMatch[1].trim() : speechResult.trim().split(/\s+/)[0];
        
        // Capitalize first letter of each word
        const formattedName = extractedName
          .split(/\s+/)
          .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
          .join(' ');
        
        console.log(`[Phone] Extracted name: "${formattedName}" from: "${speechResult}"`);
        
        // Store name in call data
        callData.userName = formattedName;
        callData.nameCollected = true;
        phoneConversations.set(callSid, callData);
        
        // Also save to conversation context for later use
        try {
          const conversation = await Conversation.findById(conversationId);
          if (conversation) {
            const currentContext = conversation.context || {};
            conversation.set('context', {
              ...currentContext,
              userName: formattedName,
            }, { strict: false });
            await conversation.save();
          }
        } catch (contextError) {
          console.error('[Phone] Error saving name to context:', contextError);
          // Continue even if context save fails
        }
        
        // Return name confirmation and ask about problem
        console.log(`[Phone] Generating name confirmation TwiML for: "${formattedName}"`);
        try {
          const twiml = generateNameConfirmationTwiML(formattedName);
          console.log(`[Phone] TwiML generated successfully, length: ${twiml.length}`);
          return res.send(twiml);
        } catch (twimlError: any) {
          console.error('[Phone] Error generating TwiML:', twimlError);
          console.error('[Phone] TwiML error details:', {
            message: twimlError?.message || String(twimlError),
            stack: twimlError?.stack,
            name: formattedName,
          });
          // Fallback: use simple TwiML without name
          const baseUrl = process.env.BASE_URL || 'http://localhost:8000';
          const cleanBaseUrl = baseUrl.replace(/\/+$/, ''); // Remove trailing slashes
          const fallbackTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Hello ${formattedName}, what's your problem?</Say>
  <Gather input="speech" action="${cleanBaseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${cleanBaseUrl}/phone/gather</Redirect>
</Response>`;
          return res.send(fallbackTwiml);
        }
      } catch (nameError) {
        console.error('[Phone] Error processing name:', nameError);
        // If name extraction fails, just ask again
        const twiml = generateListeningTwiML();
        return res.send(twiml);
      }
    }
    
    // Step 2: Name is collected, now process with AI agent
    try {
      console.log(`[Phone] Processing user input: "${speechResult}"`);
      const agentResponse = await runAgent(
        userId,
        conversationId,
        speechResult,
        'voice'
      );
      
      // Check if appointment was confirmed - if so, end the call
      if (agentResponse.state === 'CONFIRMED') {
        console.log('[Phone] Appointment confirmed - ending call');
        const confirmationMessage = agentResponse.text || "Your appointment has been booked! Thank you for calling. Goodbye!";
        const twiml = generateEndCallTwiML(confirmationMessage);
        return res.send(twiml);
      }
      
      // Wait a moment to ensure message is fully saved to database
      // This prevents race condition where audio endpoint is called before message is saved
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Generate TwiML with AI response (using ElevenLabs TTS)
      // Pass audioCache so audio can be stored temporarily
      const twiml = await generateResponseTwiML(agentResponse.text, conversationId, audioCache);
      return res.send(twiml);
    } catch (agentError) {
      console.error('[Phone] Error running agent:', agentError);
      // Return a friendly error message
      const twiml = generateEndCallTwiML("I'm sorry, I encountered an error. Please try calling again.");
      return res.send(twiml);
    }
  } catch (error) {
    console.error('[Phone] Unexpected error in gather:', error);
    console.error('[Phone] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.error('[Phone] Error details:', {
      message: error instanceof Error ? error.message : String(error),
      callSid: req.body?.CallSid,
      speechResult: req.body?.SpeechResult,
    });
    // Always return TwiML, never JSON
    const twiml = generateEndCallTwiML("I'm sorry, an application error occurred. Please try calling again.");
    return res.send(twiml);
  }
});

/**
 * Endpoint to serve audio files for Twilio Play verb
 * This serves the ElevenLabs generated audio
 */
router.get('/audio/:conversationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { conversationId } = req.params;
    const userAgent = req.headers['user-agent'] || 'unknown';
    
    console.log(`[Phone] Audio requested for conversation: ${conversationId}`);
    console.log(`[Phone] Request from: ${userAgent}`);
    console.log(`[Phone] Request headers:`, {
      'content-type': req.headers['content-type'],
      'accept': req.headers['accept'],
      'user-agent': userAgent,
    });
    
    // First, check if audio is in cache (generated by generateResponseTwiML)
    if (audioCache.has(conversationId)) {
      console.log(`[Phone] Audio found in cache for conversation: ${conversationId}`);
      const audioDataUrl = audioCache.get(conversationId)!;
      
      // Extract base64 data from data URL
      const base64Data = audioDataUrl.split(',')[1];
      if (!base64Data) {
        console.error(`[Phone] Invalid audio data URL format for conversation: ${conversationId}`);
        return res.status(500).send('Invalid audio data');
      }
      
      const audioBuffer = Buffer.from(base64Data, 'base64');
      
      console.log(`[Phone] Serving cached audio, size: ${audioBuffer.length} bytes`);
      
      // Set headers for audio playback - ensure Twilio can access it
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', audioBuffer.length.toString());
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Accept-Ranges', 'bytes');
      
      res.send(audioBuffer);
      console.log(`[Phone] Audio sent successfully for conversation: ${conversationId}`);
      
      // Clean up cache after serving (optional - can keep for a while)
      // audioCache.delete(conversationId);
      return;
    }
    
    // Fallback: Get the last message from the conversation and generate TTS
    console.log(`[Phone] Audio not in cache, generating from conversation message...`);
    const conversation = await Conversation.findById(conversationId);
    if (!conversation || !conversation.messages || conversation.messages.length === 0) {
      console.error(`[Phone] No conversation or messages found for: ${conversationId}`);
      res.status(404).setHeader('Content-Type', 'text/plain');
      return res.send('Audio not found');
    }
    
    // Get the last assistant message
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    if (lastMessage.role !== 'assistant') {
      console.error(`[Phone] Last message is not from assistant for: ${conversationId}`);
      res.status(404).setHeader('Content-Type', 'text/plain');
      return res.send('Audio not found');
    }
    
    console.log(`[Phone] Generating TTS for: "${lastMessage.text.substring(0, 50)}..."`);
    
    // Generate TTS for the message using ElevenLabs
    const audioDataUrl = await generateTTS(lastMessage.text);
    
    // Extract base64 data from data URL
    const base64Data = audioDataUrl.split(',')[1];
    if (!base64Data) {
      console.error(`[Phone] Invalid audio data URL format for conversation: ${conversationId}`);
      res.status(500).setHeader('Content-Type', 'text/plain');
      return res.send('Invalid audio data');
    }
    
    const audioBuffer = Buffer.from(base64Data, 'base64');
    
    console.log(`[Phone] Audio generated, size: ${audioBuffer.length} bytes`);
    
    // Set headers for audio playback - ensure Twilio can access it
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioBuffer.length.toString());
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Accept-Ranges', 'bytes');
    
    res.send(audioBuffer);
    console.log(`[Phone] Audio sent successfully (fallback) for conversation: ${conversationId}`);
  } catch (error) {
    console.error('[Phone] Error serving audio:', error);
    console.error('[Phone] Error details:', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      conversationId: req.params.conversationId,
    });
    
    // Return a proper error response that Twilio can handle
    res.status(500).setHeader('Content-Type', 'text/plain');
    res.send('Error generating audio');
  }
});

/**
 * Webhook endpoint for call status updates
 */
router.post('/status', (req: Request, res: Response) => {
  const callSid = req.body.CallSid;
  const callStatus = req.body.CallStatus;
  
  console.log(`[Phone] Call status update - CallSid: ${callSid}, Status: ${callStatus}`);
  
  // Clean up conversation when call ends
  if (callStatus === 'completed' || callStatus === 'failed' || callStatus === 'busy' || callStatus === 'no-answer') {
    phoneConversations.delete(callSid);
    console.log(`[Phone] Cleaned up conversation for CallSid: ${callSid}`);
  }
  
  res.status(200).send('OK');
});

/**
 * Get the Twilio phone number for frontend display
 */
router.get('/number', (req: Request, res: Response) => {
  try {
    const phoneNumber = getTwilioPhoneNumber();
    if (!phoneNumber) {
      return res.status(404).json({
        success: false,
        error: 'Phone number not configured',
      });
    }
    res.json({
      success: true,
      phoneNumber,
    });
  } catch (error) {
    console.error('[Phone] Error getting phone number:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get phone number',
    });
  }
});

export default router;
