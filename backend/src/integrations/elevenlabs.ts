// Read environment variables - check both at module load and at runtime
const getElevenLabsKey = () => process.env.ELEVENLABS_API_KEY;
const getElevenLabsVoiceId = () => process.env.ELEVENLABS_VOICE_ID || 'default';

export const generateTTS = async (text: string, voiceId?: string): Promise<string> => {
  // Read env vars at runtime to ensure they're loaded
  const ELEVENLABS_API_KEY = getElevenLabsKey();
  const ELEVENLABS_VOICE_ID = getElevenLabsVoiceId();
  
  console.log('[ElevenLabs] Checking configuration...');
  console.log('[ElevenLabs] API Key exists:', !!ELEVENLABS_API_KEY);
  console.log('[ElevenLabs] API Key length:', ELEVENLABS_API_KEY?.length || 0);
  console.log('[ElevenLabs] Voice ID:', ELEVENLABS_VOICE_ID);
  console.log('[ElevenLabs] All env vars:', Object.keys(process.env).filter(k => k.includes('ELEVEN')));
  
  if (!ELEVENLABS_API_KEY) {
    console.error('[ElevenLabs] ELEVENLABS_API_KEY is not configured');
    console.error('[ElevenLabs] Available env vars:', Object.keys(process.env).slice(0, 10));
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const voice = voiceId || ELEVENLABS_VOICE_ID || 'default';
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voice}`;

  console.log(`[ElevenLabs] Generating TTS for voice: ${voice}, text length: ${text.length}`);
  console.log(`[ElevenLabs] API Key present: ${!!ELEVENLABS_API_KEY}, Voice ID: ${voice}`);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
    }

    // For now, return a data URL or save to file system
    // In production, you might want to save to S3 or similar and return URL
    const audioBuffer = await response.arrayBuffer();
    const base64Audio = Buffer.from(audioBuffer).toString('base64');
    
    console.log(`[ElevenLabs] TTS generation successful, audio size: ${audioBuffer.byteLength} bytes, base64 length: ${base64Audio.length}`);
    
    // Return data URL (in production, upload to storage and return URL)
    const dataUrl = `data:audio/mpeg;base64,${base64Audio}`;
    return dataUrl;
  } catch (error) {
    console.error('ElevenLabs TTS error:', error);
    throw error;
  }
};
