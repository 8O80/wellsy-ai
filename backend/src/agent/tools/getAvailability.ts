import { Clinic } from '../../db/Clinic';
import { Appointment } from '../../db/Appointment';
import mongoose from 'mongoose';

export interface TimeSlot {
  startTime: Date;
  endTime: Date;
  available: boolean;
}

// Mock availability generator - in production, integrate with Google Calendar or scheduling system
export const getAvailabilityTool = async (args: {
  clinicId: string;
  from: Date;
  to: Date;
}): Promise<TimeSlot[]> => {
  const { clinicId, from, to } = args;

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
      console.error(`[getAvailability] Invalid clinic ID format: "${clinicId}". Expected MongoDB ObjectId or Google Place ID.`);
      throw new Error(`Invalid clinic ID format: "${clinicId}". Please use a valid clinic ID from the search results.`);
    }
  }
  
  if (!clinic) {
    throw new Error(`Clinic not found for ID: "${clinicId}"`);
  }

  // Get existing appointments for this clinic in the time range
  const existingAppointments = await Appointment.find({
    clinicId,
    startTime: { $gte: from, $lte: to },
    status: { $in: ['pending', 'confirmed'] },
  });

  // Generate mock slots (every 30 minutes, 9 AM - 5 PM)
  const slots: TimeSlot[] = [];
  const startDate = new Date(from);
  const endDate = new Date(to);
  
  // Set to 9 AM on start date
  let current = new Date(startDate);
  current.setHours(9, 0, 0, 0);
  
  while (current <= endDate) {
    // Only generate slots for weekdays (Mon-Fri)
    const dayOfWeek = current.getDay();
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      // Check if slot is within business hours (9 AM - 5 PM)
      const hour = current.getHours();
      if (hour >= 9 && hour < 17) {
        const slotEnd = new Date(current);
        slotEnd.setMinutes(slotEnd.getMinutes() + 30);
        
        // Check if slot conflicts with existing appointment
        const hasConflict = existingAppointments.some((apt) => {
          const aptStart = new Date(apt.startTime);
          const aptEnd = new Date(apt.endTime);
          return (
            (current >= aptStart && current < aptEnd) ||
            (slotEnd > aptStart && slotEnd <= aptEnd) ||
            (current <= aptStart && slotEnd >= aptEnd)
          );
        });
        
        slots.push({
          startTime: new Date(current),
          endTime: slotEnd,
          available: !hasConflict,
        });
      }
    }
    
    // Move to next 30-minute slot
    current.setMinutes(current.getMinutes() + 30);
    
    // If past 5 PM, move to next day
    if (current.getHours() >= 17) {
      current.setDate(current.getDate() + 1);
      current.setHours(9, 0, 0, 0);
    }
  }

  return slots.filter((slot) => slot.available);
};
