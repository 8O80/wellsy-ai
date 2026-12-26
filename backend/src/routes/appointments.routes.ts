import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthRequest } from '../auth/auth.middleware';
import { Appointment } from '../db/Appointment';
import { Clinic } from '../db/Clinic';
import { createAppointmentTool } from '../agent/tools/createAppointment';
import { createError } from '../utils/errors';

const router = Router();

// Get user appointments
router.get('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;

    const appointments = await Appointment.find({ userId })
      .sort({ startTime: -1 })
      .populate('clinicId', 'name address phoneNumber')
      .lean();

    res.json({
      success: true,
      appointments: appointments.map((apt) => ({
        id: apt._id.toString(),
        clinic: apt.clinicId,
        startTime: apt.startTime,
        endTime: apt.endTime,
        status: apt.status,
        reasonSummary: apt.reasonSummary,
        createdAt: apt.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Check availability for a specific clinic and time slot
router.post('/check-availability', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { clinicId, slot } = req.body;

    if (!clinicId || !slot || !slot.startTime || !slot.endTime) {
      throw createError(400, 'clinicId and slot with startTime and endTime are required');
    }

    // Verify clinic exists
    const clinic = await Clinic.findById(clinicId);
    if (!clinic) {
      throw createError(404, 'Clinic not found');
    }

    const startTime = new Date(slot.startTime);
    const endTime = new Date(slot.endTime);

    // Check database for conflicts at this specific clinic (check for overlapping time slots)
    const conflictingAppointment = await Appointment.findOne({
      clinicId,
      status: { $in: ['pending', 'confirmed'] },
      $or: [
        // New appointment starts during existing appointment
        { startTime: { $lte: startTime }, endTime: { $gt: startTime } },
        // New appointment ends during existing appointment
        { startTime: { $lt: endTime }, endTime: { $gte: endTime } },
        // New appointment completely contains existing appointment
        { startTime: { $gte: startTime }, endTime: { $lte: endTime } },
        // Existing appointment completely contains new appointment
        { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
      ],
    });

    // Also check the shared schedule (JSON file)
    const { checkAvailability } = require('../integrations/appointmentSchedule');
    const scheduleAvailability = checkAvailability(startTime, endTime);

    const isAvailable = !conflictingAppointment && scheduleAvailability.available;

    if (!isAvailable) {
      // Find nearby available slots
      const { findNearbyAvailableSlots } = require('../integrations/appointmentSchedule');
      const nearbySlots = await findNearbyAvailableSlots(startTime, endTime, 7, clinicId);

      return res.json({
        success: true,
        available: false,
        message: 'This time slot is not available at this clinic.',
        alternativeSlots: nearbySlots.map((s: any) => ({
          startTime: s.startTime.toISOString(),
          endTime: s.endTime.toISOString(),
          dayName: s.dayName,
          timeString: s.timeString,
        })),
      });
    }

    return res.json({
      success: true,
      available: true,
      message: 'This time slot is available.',
    });
  } catch (error) {
    next(error);
  }
});

// Create appointment
router.post('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { clinicId, slot, reasonSummary, acceptAlternative } = req.body;

    if (!clinicId || !slot || !reasonSummary) {
      throw createError(400, 'clinicId, slot, and reasonSummary are required');
    }

    if (!slot.startTime || !slot.endTime) {
      throw createError(400, 'slot must have startTime and endTime');
    }

    // Verify clinic exists
    const clinic = await Clinic.findById(clinicId);
    if (!clinic) {
      throw createError(404, 'Clinic not found');
    }

    const result = await createAppointmentTool({
      userId,
      clinicId,
      slot: {
        startTime: new Date(slot.startTime),
        endTime: new Date(slot.endTime),
      },
      reasonSummary,
      acceptAlternative,
    });

    // If appointment is not available, return alternative slots
    if (!result.available) {
      return res.status(200).json({
        success: false,
        available: false,
        message: result.message,
        alternativeSlots: result.alternativeSlots,
      });
    }

    // Appointment was created successfully
    const appointment = await Appointment.findById(result.appointmentId)
      .populate('clinicId', 'name address phoneNumber')
      .lean();

    res.status(201).json({
      success: true,
      available: true,
      appointment: {
        id: appointment!._id.toString(),
        clinic: appointment!.clinicId,
        startTime: appointment!.startTime,
        endTime: appointment!.endTime,
        status: appointment!.status,
        reasonSummary: appointment!.reasonSummary,
        confirmation: result.confirmation || result.message,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
