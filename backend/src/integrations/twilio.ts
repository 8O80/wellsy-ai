import twilio from 'twilio';
import { generateTTS } from './elevenlabs';

// Lazy loading of credentials - only check when actually needed
// This ensures dotenv.config() has time to run before we check
let twilioClientInstance: twilio.Twilio | null = null;
let twilioPhoneNumber: string | undefined = undefined;
let credentialsChecked = false;

// Function to check and load credentials (called lazily)
const checkAndLoadCredentials = (): { client: twilio.Twilio | null; phoneNumber: string | undefined } => {
  if (credentialsChecked) {
    return { client: twilioClientInstance, phoneNumber: twilioPhoneNumber };
  }
  
  credentialsChecked = true;
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const phoneNumber = process.env.TWILIO_PHONE_NUMBER;

  // Debug: Log what we're reading from environment
  console.log('[Twilio] Environment check:');
  console.log('[Twilio] TWILIO_ACCOUNT_SID:', accountSid ? `${accountSid.substring(0, 10)}...` : 'NOT SET');
  console.log('[Twilio] TWILIO_AUTH_TOKEN:', authToken ? 'SET (hidden)' : 'NOT SET');
  console.log('[Twilio] TWILIO_PHONE_NUMBER:', phoneNumber || 'NOT SET');
  
  // Check if .env file might be in wrong location
  const fs = require('fs');
  const path = require('path');
  const envPath = path.join(__dirname, '..', '.env');
  const envExists = fs.existsSync(envPath);
  console.log('[Twilio] .env file location:', envPath);
  console.log('[Twilio] .env file exists:', envExists ? 'YES' : 'NO');

  if (!accountSid || !authToken || !phoneNumber) {
    console.warn('[Twilio] ⚠️ Missing Twilio credentials. Phone calls and SMS will not work.');
    if (!envExists) {
      console.error('[Twilio] ❌ .env file not found at:', envPath);
      console.error('[Twilio] Please create .env file in back-end/ directory');
    } else {
      console.warn('[Twilio] .env file exists but credentials are missing');
      console.warn('[Twilio] Make sure your .env file contains:');
      console.warn('[Twilio]   TWILIO_ACCOUNT_SID=AC...');
      console.warn('[Twilio]   TWILIO_AUTH_TOKEN=...');
      console.warn('[Twilio]   TWILIO_PHONE_NUMBER=+1234567890');
    }
    console.warn('[Twilio] Make sure you restarted the server after adding credentials');
    twilioClientInstance = null;
    twilioPhoneNumber = undefined;
  } else {
    console.log('[Twilio] ✅ Twilio credentials loaded successfully');
    twilioClientInstance = twilio(accountSid, authToken);
    twilioPhoneNumber = phoneNumber;
  }
  
  return { client: twilioClientInstance, phoneNumber: twilioPhoneNumber };
};

// Get credentials (lazy initialization)
export const getTwilioClient = (): twilio.Twilio | null => {
  const { client } = checkAndLoadCredentials();
  return client;
};

// For backward compatibility - but this will be null until first use
// Use getTwilioClient() instead for guaranteed initialization
export const twilioClient = null;

// Get base URL at runtime to ensure it's loaded from .env
const getBaseUrl = (): string => {
  const url = process.env.BASE_URL || 'http://localhost:8000';
  if (!url || url.trim() === '') {
    console.warn('[Twilio] BASE_URL is not set, using default: http://localhost:8000');
    return 'http://localhost:8000';
  }
  // Remove trailing slash if present
  return url.replace(/\/+$/, '');
};

export const getTwilioPhoneNumber = (): string | undefined => {
  const { phoneNumber } = checkAndLoadCredentials();
  return phoneNumber;
};

// Function to verify credentials are loaded (call this after server starts)
export const verifyTwilioCredentials = (): boolean => {
  const { client, phoneNumber } = checkAndLoadCredentials();
  if (client && phoneNumber) {
    console.log('[Twilio] ✅ Credentials verified successfully');
    return true;
  } else {
    console.error('[Twilio] ❌ Credentials verification failed');
    console.error('[Twilio] Please check:');
    console.error('[Twilio]   1. .env file exists in back-end/ directory');
    console.error('[Twilio]   2. TWILIO_ACCOUNT_SID is set');
    console.error('[Twilio]   3. TWILIO_AUTH_TOKEN is set');
    console.error('[Twilio]   4. TWILIO_PHONE_NUMBER is set (format: +1234567890)');
    console.error('[Twilio]   5. Server was restarted after adding credentials');
    return false;
  }
};

/**
 * Generate TwiML for greeting message (asks for name first)
 */
export const generateGreetingTwiML = (): string => {
  const baseUrl = getBaseUrl();
  const greeting = "Hello, I am Wellsy, your health companion. May I know your name, please?";
  
  // Use Twilio's Say verb for initial greeting
  // Then Gather to listen for user input
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${greeting}</Say>
  <Gather input="speech" action="${baseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${baseUrl}/phone/gather</Redirect>
</Response>`;
};

/**
 * Escape XML special characters
 */
const escapeXml = (text: string): string => {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

/**
 * Generate TwiML for name confirmation and problem question
 */
export const generateNameConfirmationTwiML = (name: string): string => {
  try {
    if (!name || typeof name !== 'string' || name.trim() === '') {
      console.warn('[Twilio] Invalid name provided to generateNameConfirmationTwiML:', name);
      name = 'there'; // Fallback name
    }
    
    const baseUrl = getBaseUrl();
    // Escape name to prevent XML issues
    const safeName = escapeXml(name.trim());
    const message = `Hello ${safeName}, what's your problem?`;
    
    console.log(`[Twilio] Generating name confirmation for: "${name}" (safe: "${safeName}")`);
    console.log(`[Twilio] BASE_URL: ${baseUrl}`);
    
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${message}</Say>
  <Gather input="speech" action="${baseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${baseUrl}/phone/gather</Redirect>
</Response>`;
    
    console.log(`[Twilio] TwiML generated successfully, length: ${twiml.length}`);
    return twiml;
  } catch (error: any) {
    console.error('[Twilio] Error in generateNameConfirmationTwiML:', error);
    console.error('[Twilio] Error details:', {
      message: error?.message || String(error),
      stack: error?.stack,
      name: name,
    });
    // Fallback TwiML
    const fallbackBaseUrl = (process.env.BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
    const safeName = name && typeof name === 'string' ? escapeXml(name.trim()) : 'there';
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Hello ${safeName}, what's your problem?</Say>
  <Gather input="speech" action="${fallbackBaseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${fallbackBaseUrl}/phone/gather</Redirect>
</Response>`;
  }
};

/**
 * Generate TwiML for AI response with ElevenLabs audio
 * Generates TTS audio and stores it temporarily for the audio endpoint to serve
 */
export const generateResponseTwiML = async (
  aiResponse: string, 
  conversationId: string,
  audioCache?: Map<string, string>
): Promise<string> => {
  const baseUrl = getBaseUrl();
  try {
    console.log(`[Twilio] Generating TTS for response (length: ${aiResponse.length})...`);
    // Generate audio using ElevenLabs
    const audioDataUrl = await generateTTS(aiResponse);
    console.log(`[Twilio] TTS generated successfully, storing in cache for conversation: ${conversationId}`);
    
    // Store audio in cache if provided (for audio endpoint to serve)
    if (audioCache) {
      audioCache.set(conversationId, audioDataUrl);
      console.log(`[Twilio] Audio cached for conversation: ${conversationId}`);
    }
    
    // Since Twilio needs a publicly accessible URL, we'll use the audio endpoint
    // Ensure the URL is properly encoded and uses HTTPS
    const audioEndpoint = `${baseUrl}/phone/audio/${conversationId}`;
    const safeAudioEndpoint = escapeXml(audioEndpoint);
    
    console.log(`[Twilio] Generated audio endpoint: ${audioEndpoint}`);
    
    // Use Play verb to play the ElevenLabs generated audio
    // Add a short pause after playing to ensure audio completes before Gather starts
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Play>${safeAudioEndpoint}</Play>
  <Pause length="1"/>
  <Gather input="speech" action="${baseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${baseUrl}/phone/gather</Redirect>
</Response>`;
  } catch (error) {
    console.error('[Twilio] Error generating TTS, using fallback:', error);
    // Fallback to Twilio's Say verb if TTS fails
    const safeResponse = escapeXml(aiResponse);
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${safeResponse}</Say>
  <Gather input="speech" action="${baseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US" timeout="10">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${baseUrl}/phone/gather</Redirect>
</Response>`;
  }
};

/**
 * Generate TwiML for listening (waiting for user input)
 */
export const generateListeningTwiML = (): string => {
  const baseUrl = getBaseUrl();
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${baseUrl}/phone/gather" method="POST" speechTimeout="auto" language="en-US">
    <Say voice="alice">I'm listening.</Say>
  </Gather>
  <Redirect>${baseUrl}/phone/gather</Redirect>
</Response>`;
};

/**
 * Generate TwiML for ending call
 */
export const generateEndCallTwiML = (message: string = "Thank you for calling. Goodbye!"): string => {
  const safeMessage = escapeXml(message);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${safeMessage}</Say>
  <Hangup/>
</Response>`;
};

/**
 * Send SMS message using Twilio
 */
export const sendSMS = async (to: string, message: string): Promise<void> => {
  // Get credentials (lazy loading ensures .env is loaded)
  const { client: clientToUse, phoneNumber: phoneToUse } = checkAndLoadCredentials();
  
  if (!clientToUse || !phoneToUse) {
    console.warn('[Twilio] ⚠️ SMS NOT SENT: Twilio credentials not configured.');
    console.warn('[Twilio] Make sure .env file is in back-end/ directory and server was restarted');
    // Don't throw error - just return silently so appointment creation can continue
    return;
  }

  try {
    // Normalize phone number format (remove spaces, dashes, parentheses)
    const normalizedTo = to.replace(/[\s\-\(\)]/g, '');
    // Ensure it starts with + if it doesn't
    const formattedTo = normalizedTo.startsWith('+') ? normalizedTo : `+1${normalizedTo}`;
    
    console.log(`[Twilio] 📱 Sending SMS to ${formattedTo} (original: ${to})...`);
    console.log(`[Twilio] From: ${phoneToUse}`);
    const result = await clientToUse.messages.create({
      body: message,
      from: phoneToUse,
      to: formattedTo,
    });
    console.log(`[Twilio] ✅ SMS sent successfully to ${to} (SID: ${result.sid})`);
  } catch (error: any) {
    console.error('[Twilio] ❌ Error sending SMS:', error.message || error);
    console.error('[Twilio] Error details:', {
      code: error.code,
      status: error.status,
      to,
      from: phoneToUse,
    });
    // Don't throw error - just log it so appointment creation can continue
    // SMS is not critical for appointment creation
  }
};

/**
 * Send appointment confirmation SMS to patient
 */
export const sendPatientConfirmationSMS = async (
  patientPhone: string,
  patientName: string,
  appointmentDate: Date,
  clinicName: string,
  clinicAddress: string
): Promise<void> => {
  const dateStr = appointmentDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = appointmentDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const message = `Hi ${patientName}, your appointment is confirmed!\n\nDate: ${dateStr}\nTime: ${timeStr}\nClinic: ${clinicName}\nAddress: ${clinicAddress}\n\nWe look forward to seeing you!`;

  await sendSMS(patientPhone, message);
};

/**
 * Send appointment notification SMS to clinic (or admin number)
 */
export const sendClinicNotificationSMS = async (
  clinicPhone: string,
  appointmentDetails: {
    patientName: string;
    patientPhone: string;
    appointmentDate: Date;
    reasonSummary?: string;
    clinicName?: string;
    clinicAddress?: string;
  }
): Promise<void> => {
  const dateStr = appointmentDetails.appointmentDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = appointmentDetails.appointmentDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const clinicInfo = appointmentDetails.clinicName 
    ? `\nClinic: ${appointmentDetails.clinicName}${appointmentDetails.clinicAddress ? `\nAddress: ${appointmentDetails.clinicAddress}` : ''}`
    : '';
  const message = `New Appointment Scheduled${clinicInfo}\n\nPatient: ${appointmentDetails.patientName}\nPhone: ${appointmentDetails.patientPhone}\nDate: ${dateStr}\nTime: ${timeStr}${appointmentDetails.reasonSummary ? `\nReason: ${appointmentDetails.reasonSummary}` : ''}\n\nPlease confirm availability.`;

  await sendSMS(clinicPhone, message);
};
