import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/auth.middleware';
import { getAvailabilityTool } from '../agent/tools/getAvailability';
import { createError } from '../utils/errors';

const router = Router();

// Mock clinic slots endpoint (for "call clinic" feature)
router.get('/clinics/:id/slots', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: clinicId } = req.params;
    const { from, to } = req.query;

    if (!from || !to) {
      throw createError(400, 'from and to query parameters are required (ISO date strings)');
    }

    const slots = await getAvailabilityTool({
      clinicId,
      from: new Date(from as string),
      to: new Date(to as string),
    });

    res.json({
      success: true,
      clinicId,
      slots: slots.map((slot) => ({
        startTime: slot.startTime.toISOString(),
        endTime: slot.endTime.toISOString(),
        available: slot.available,
      })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
