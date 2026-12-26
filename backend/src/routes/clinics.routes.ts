import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthRequest } from '../auth/auth.middleware';
import { searchClinicsTool } from '../agent/tools/searchClinics';
import { createError } from '../utils/errors';

const router = Router();

router.get('/nearby', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { lat, lng, radius } = req.query;

    if (!lat || !lng) {
      throw createError(400, 'lat and lng query parameters are required');
    }

    const latitude = parseFloat(lat as string);
    const longitude = parseFloat(lng as string);
    const searchRadius = radius ? parseFloat(radius as string) : 5000;

    if (isNaN(latitude) || isNaN(longitude)) {
      throw createError(400, 'Invalid lat or lng values');
    }

    const clinics = await searchClinicsTool({
      lat: latitude,
      lng: longitude,
      radius: searchRadius,
    });

    res.json({
      success: true,
      clinics,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
