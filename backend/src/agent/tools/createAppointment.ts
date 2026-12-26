import { Appointment } from '../../db/Appointment';
import { Clinic } from '../../db/Clinic';
import { Profile } from '../../db/Profile';
import { createError } from '../../utils/errors';
import mongoose from 'mongoose';
import {
  checkAvailability,
  findNearbyAvailableSlots,
  addAppointment,
} from '../../integrations/appointmentSchedule';
import {
  sendPatientConfirmationSMS,
  sendClinicNotificationSMS,
} from '../../integrations/twilio';

export interface CreateAppointmentArgs {
  userId: string;
  clinicId: string;
  slot: {
    startTime: Date;
    endTime: Date;
  };
  reasonSummary: string;
  acceptAlternative?: boolean; // If true, user accepted an alternative slot
}

export interface CreateAppointmentResult {
  appointmentId?: string;
  confirmation?: string;
  available: boolean;
  alternativeSlots?: Array<{
    startTime: Date;
    endTime: Date;
    dayName: string;
    timeString: string;
  }>;
  message: string;
}

export const createAppointmentTool = async (
  args: CreateAppointmentArgs
): Promise<CreateAppointmentResult> => {
  const { userId, clinicId, slot, reasonSummary, acceptAlternative } = args;

  // Validate and find clinic
  let clinic = null;
  
  // Check if clinicId is a valid MongoDB ObjectId
  if (mongoose.Types.ObjectId.isValid(clinicId)) {
    clinic = await Clinic.findById(clinicId);
  } else {
    // If not a valid ObjectId, try to find by other means
    // Check if it's a Google Place ID format
    clinic = await Clinic.findOne({ googlePlaceId: clinicId });
    
    // If still not found and it looks like "clinic_1" format, log error
    if (!clinic && /^clinic_/i.test(clinicId)) {
      console.error(`[createAppointment] Invalid clinic ID format: "${clinicId}". Expected MongoDB ObjectId or Google Place ID.`);
      throw createError(400, `Invalid clinic ID format: "${clinicId}". Please use a valid clinic ID from the search results.`);
    }
  }
  
  if (!clinic) {
    throw createError(404, `Clinic not found for ID: "${clinicId}"`);
  }

  // Check availability using JSON-based schedule (shared for all clinics)
  console.log('[createAppointment] Checking availability in appointments.json for:', {
    startTime: slot.startTime.toISOString(),
    endTime: slot.endTime.toISOString(),
    clinicId,
  });
  
  let availability;
  try {
    availability = checkAvailability(slot.startTime, slot.endTime);
    console.log('[createAppointment] Availability check result:', {
      available: availability.available,
      busySlotsCount: availability.busySlots.length,
    });
  } catch (error: any) {
    console.error('[createAppointment] Error checking schedule availability:', error);
    // If schedule check fails, fall back to database check - check for overlapping time slots
    const conflictingAppointment = await Appointment.findOne({
      clinicId,
      status: { $in: ['pending', 'confirmed'] },
      $or: [
        // New appointment starts during existing appointment
        { startTime: { $lte: slot.startTime }, endTime: { $gt: slot.startTime } },
        // New appointment ends during existing appointment
        { startTime: { $lt: slot.endTime }, endTime: { $gte: slot.endTime } },
        // New appointment completely contains existing appointment
        { startTime: { $gte: slot.startTime }, endTime: { $lte: slot.endTime } },
        // Existing appointment completely contains new appointment
        { startTime: { $lte: slot.startTime }, endTime: { $gte: slot.endTime } },
      ],
    });

    if (conflictingAppointment) {
      console.log('[createAppointment] Found conflicting appointment in database (fallback check):', {
        existingStart: conflictingAppointment.startTime,
        existingEnd: conflictingAppointment.endTime,
        requestedStart: slot.startTime,
        requestedEnd: slot.endTime,
      });
      throw createError(409, 'Time slot is no longer available');
    }

    // Continue with appointment creation even if schedule check failed
    availability = { available: true, busySlots: [] };
    console.log('[createAppointment] Schedule check failed, using database check result');
  }

  // Also check database for conflicts (double-check) - check for overlapping time slots
  console.log('[createAppointment] Checking database for conflicts at clinic:', clinicId);
  console.log('[createAppointment] Requested slot:', {
    start: slot.startTime.toISOString(),
    end: slot.endTime.toISOString(),
  });
  
  // First, let's see all appointments for this clinic to debug
  const allClinicAppointments = await Appointment.find({
    clinicId,
    status: { $in: ['pending', 'confirmed'] },
  }).select('startTime endTime status').lean();
  
  console.log('[createAppointment] All existing appointments for this clinic:', allClinicAppointments.map(apt => ({
    start: apt.startTime,
    end: apt.endTime,
    status: apt.status,
  })));
  
  const conflictingAppointment = await Appointment.findOne({
    clinicId,
    status: { $in: ['pending', 'confirmed'] },
    $or: [
      // New appointment starts during existing appointment
      { startTime: { $lte: slot.startTime }, endTime: { $gt: slot.startTime } },
      // New appointment ends during existing appointment
      { startTime: { $lt: slot.endTime }, endTime: { $gte: slot.endTime } },
      // New appointment completely contains existing appointment
      { startTime: { $gte: slot.startTime }, endTime: { $lte: slot.endTime } },
      // Existing appointment completely contains new appointment
      { startTime: { $lte: slot.startTime }, endTime: { $gte: slot.endTime } },
    ],
  });

  if (conflictingAppointment) {
    console.log('[createAppointment] ❌ Found conflicting appointment in database:', {
      existingId: conflictingAppointment._id,
      existingStart: conflictingAppointment.startTime,
      existingEnd: conflictingAppointment.endTime,
      existingStatus: conflictingAppointment.status,
      requestedStart: slot.startTime,
      requestedEnd: slot.endTime,
    });
    
    // Don't throw error - instead find nearby available slots and return them
    console.log('[createAppointment] Finding nearby available slots...');
    try {
      const { findNearbyAvailableSlots } = require('../../integrations/appointmentSchedule');
      const nearbySlots = await findNearbyAvailableSlots(
        slot.startTime,
        slot.endTime,
        7, // Search next 7 days
        clinicId // Pass clinicId to check database conflicts
      );
      
      // Also check database for available slots on the same date first
      const requestedDate = new Date(slot.startTime);
      requestedDate.setHours(0, 0, 0, 0);
      const nextDay = new Date(requestedDate);
      nextDay.setDate(nextDay.getDate() + 1);
      
      // Filter nearby slots to prioritize same date, then next day, then others
      const sameDateSlots = nearbySlots.filter((s: any) => {
        const slotDate = new Date(s.startTime);
        slotDate.setHours(0, 0, 0, 0);
        return slotDate.getTime() === requestedDate.getTime();
      });
      
      const nextDaySlots = nearbySlots.filter((s: any) => {
        const slotDate = new Date(s.startTime);
        slotDate.setHours(0, 0, 0, 0);
        return slotDate.getTime() === nextDay.getTime();
      });
      
      // Combine: same date first, then next day, then others
      const prioritizedSlots = [...sameDateSlots, ...nextDaySlots, ...nearbySlots.filter((s: any) => {
        const slotDate = new Date(s.startTime);
        slotDate.setHours(0, 0, 0, 0);
        return slotDate.getTime() !== requestedDate.getTime() && slotDate.getTime() !== nextDay.getTime();
      })];
      
      // Remove duplicates
      const uniqueSlots = prioritizedSlots.filter((slot, index, self) =>
        index === self.findIndex(s => s.startTime.getTime() === slot.startTime.getTime())
      );
      
      if (uniqueSlots.length > 0) {
        const firstAlternative = uniqueSlots[0];
        const dateStr = firstAlternative.startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        });
        
        console.log('[createAppointment] Found alternative slots:', uniqueSlots.length);
        return {
          available: false,
          alternativeSlots: uniqueSlots.slice(0, 5).map((s) => ({
            startTime: s.startTime,
            endTime: s.endTime,
            dayName: s.dayName,
            timeString: s.timeString,
          })),
          message: `Sorry, the requested time slot is not available. The nearest available appointment is ${dateStr} at ${firstAlternative.timeString}. Would you like to book that instead?`,
        };
      } else {
        return {
          available: false,
          message: 'Sorry, there are no available slots in the next 7 days. Please try a different date range.',
        };
      }
    } catch (error: any) {
      console.error('[createAppointment] Error finding nearby slots:', error);
      return {
        available: false,
        message: 'Sorry, the requested time slot is not available. Please try a different time.',
      };
    }
  }
  
  console.log('[createAppointment] ✅ No conflicts found in database - proceeding with appointment creation');

  // If slot is not available and user hasn't accepted an alternative
  if (!availability.available && !acceptAlternative) {
    // Find nearby available slots
    try {
      const nearbySlots = await findNearbyAvailableSlots(
        slot.startTime,
        slot.endTime,
        7, // Search next 7 days
        clinicId // Pass clinicId to check database conflicts
      );

      if (nearbySlots.length > 0) {
        const firstAlternative = nearbySlots[0];
        const dateStr = firstAlternative.startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        });

        return {
          available: false,
          alternativeSlots: nearbySlots.map((s) => ({
            startTime: s.startTime,
            endTime: s.endTime,
            dayName: s.dayName,
            timeString: s.timeString,
          })),
          message: `Sorry, the requested time slot is not available. The nearest available slot is ${dateStr} at ${firstAlternative.timeString}. Would you like to book this time instead?`,
        };
      } else {
        return {
          available: false,
          message: 'Sorry, there are no available slots in the next 7 days. Please try a different date range.',
        };
      }
    } catch (error: any) {
      console.error('Error finding nearby slots:', error);
      return {
        available: false,
        message: 'Sorry, the requested time slot is not available. Please try a different time.',
      };
    }
  }

  // Slot is available (or user accepted alternative), create appointment
  // Get user profile for patient information
  const profile = await Profile.findOne({ userId });
  const patientName = profile
    ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Patient'
    : 'Patient';
  const patientPhone = profile?.phoneNumber;

  // Add appointment to JSON schedule (shared for all clinics)
  let scheduleAppointmentId: string | undefined;
  try {
    scheduleAppointmentId = addAppointment(
      slot.startTime,
      slot.endTime,
      patientName,
      reasonSummary,
      patientPhone || undefined, // Pass phone number if available
      clinic.name || undefined // Pass clinic name if available
    );
    console.log('[createAppointment] Appointment added to schedule with ID:', scheduleAppointmentId, 'Clinic:', clinic.name);
  } catch (error: any) {
    console.error('[createAppointment] Error adding appointment to schedule:', error);
    // Continue with appointment creation even if schedule update failed
  }

  const appointment = await Appointment.create({
    userId,
    clinicId,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: 'confirmed',
    reasonSummary,
    calendarEventId: scheduleAppointmentId, // Store the schedule appointment ID
  });

  // Send SMS notifications (non-blocking - errors won't stop appointment creation)
  try {
    // Send confirmation to patient
    if (patientPhone) {
      await sendPatientConfirmationSMS(
        patientPhone,
        patientName,
        slot.startTime,
        clinic.name,
        clinic.address
      );
    } else {
      console.log('[createAppointment] No patient phone number available, skipping SMS');
    }

    // Send notification to clinic/admin if configured
    const adminPhoneNumber = process.env.ADMIN_NOTIFICATION_PHONE;
    if (adminPhoneNumber) {
      await sendClinicNotificationSMS(adminPhoneNumber, {
        patientName,
        patientPhone: patientPhone || 'Not provided',
        appointmentDate: slot.startTime,
        reasonSummary,
        clinicName: clinic.name,
        clinicAddress: clinic.address,
      });
      console.log('[createAppointment] Clinic notification sent to configured admin number');
    } else {
      console.log('[createAppointment] ADMIN_NOTIFICATION_PHONE not set, skipping clinic SMS');
    }
  } catch (error: any) {
    // SMS errors are non-critical - log but don't fail appointment creation
    console.warn('[createAppointment] SMS notification failed (non-critical):', error.message || error);
  }

  const dateStr = slot.startTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = slot.startTime.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const confirmation = `Appointment confirmed for ${clinic.name} on ${dateStr} at ${timeStr}. Address: ${clinic.address}. Confirmation SMS has been sent.`;

  return {
    appointmentId: appointment._id.toString(),
    confirmation,
    available: true,
    message: confirmation,
  };
};
