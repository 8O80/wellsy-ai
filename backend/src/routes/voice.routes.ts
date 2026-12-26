import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/auth.middleware';
import { generateTTS } from '../integrations/elevenlabs';
import { createError } from '../utils/errors';

const router = Router();

router.post('/tts', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { text, voiceId } = req.body;

    if (!text) {
      throw createError(400, 'text is required');
    }

    const audioUrl = await generateTTS(text, voiceId);

    res.json({
      success: true,
      audioUrl,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
