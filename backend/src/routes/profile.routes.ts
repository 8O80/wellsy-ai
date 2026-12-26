import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthRequest } from '../auth/auth.middleware';
import { Profile } from '../db/Profile';
import { createError } from '../utils/errors';

const router = Router();

// Get profile
router.get('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;

    let profile = await Profile.findOne({ userId });
    if (!profile) {
      // Create default profile
      profile = await Profile.create({ userId });
    }

    res.json({
      success: true,
      profile: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        age: profile.age,
        dateOfBirth: profile.dateOfBirth,
        phoneNumber: profile.phoneNumber,
        allergies: profile.allergies || [],
        medications: profile.medications || [],
        medicalHistory: profile.medicalHistory || [],
        emergencyContact: profile.emergencyContact,
        memorySummary: profile.memorySummary,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Update profile
router.put('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const {
      firstName,
      lastName,
      age,
      dateOfBirth,
      phoneNumber,
      allergies,
      medications,
      medicalHistory,
      emergencyContact,
    } = req.body;

    const profile = await Profile.findOneAndUpdate(
      { userId },
      {
        $set: {
          ...(firstName !== undefined && { firstName }),
          ...(lastName !== undefined && { lastName }),
          ...(age !== undefined && { age: age ? parseInt(age) : undefined }),
          ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
          ...(phoneNumber !== undefined && { phoneNumber }),
          ...(allergies !== undefined && { allergies }),
          ...(medications !== undefined && { medications }),
          ...(medicalHistory !== undefined && { medicalHistory }),
          ...(emergencyContact !== undefined && { emergencyContact }),
        },
      },
      { new: true, upsert: true }
    );

    res.json({
      success: true,
      profile: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        age: profile.age,
        dateOfBirth: profile.dateOfBirth,
        phoneNumber: profile.phoneNumber,
        allergies: profile.allergies || [],
        medications: profile.medications || [],
        medicalHistory: profile.medicalHistory || [],
        emergencyContact: profile.emergencyContact,
        memorySummary: profile.memorySummary,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get memory summary
router.get('/memory', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;

    const profile = await Profile.findOne({ userId });
    if (!profile || !profile.memorySummary) {
      return res.json({
        success: true,
        memorySummary: null,
      });
    }

    res.json({
      success: true,
      memorySummary: profile.memorySummary,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
