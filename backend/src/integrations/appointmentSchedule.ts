import * as fs from 'fs';
import * as path from 'path';

export interface AppointmentSlot {
  id: string;
  startTime: string;
  endTime: string;
  patientName: string;
  reason: string;
  phoneNumber?: string;
  clinicName?: string;
}

export interface AppointmentSchedule {
  appointments: AppointmentSlot[];
  businessHours: {
    start: string;
    end: string;
    days: number[];
    slotDuration: number;
  };
  note?: string;
}

export interface CalendarAvailability {
  available: boolean;
  busySlots: Array<{ start: Date; end: Date }>;
}

export interface NearbySlot {
  startTime: Date;
  endTime: Date;
  dayName: string;
  timeString: string;
}

// Path to the appointments JSON file
const APPOINTMENTS_FILE_PATH = path.join(__dirname, '../../data/appointments.json');

/**
 * Read appointments from JSON file
 */
export const readAppointments = (): AppointmentSchedule => {
  try {
    const fileContent = fs.readFileSync(APPOINTMENTS_FILE_PATH, 'utf-8');
    return JSON.parse(fileContent);
  } catch (error: any) {
    console.error('Error reading appointments file:', error);
    // Return empty schedule if file doesn't exist
    return {
      appointments: [],
      businessHours: {
        start: '09:00',
        end: '17:00',
        days: [1, 2, 3, 4, 5],
        slotDuration: 30,
      },
    };
  }
};

/**
 * Write appointments to JSON file
 */
export const writeAppointments = (schedule: AppointmentSchedule): void => {
  try {
    // Ensure directory exists
    const dir = path.dirname(APPOINTMENTS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(APPOINTMENTS_FILE_PATH, JSON.stringify(schedule, null, 2), 'utf-8');
  } catch (error: any) {
    console.error('Error writing appointments file:', error);
    throw new Error(`Failed to write appointments: ${error.message}`);
  }
};

/**
 * Add a new appointment to the schedule
 */
export const addAppointment = (
  startTime: Date,
  endTime: Date,
  patientName: string,
  reason: string,
  phoneNumber?: string,
  clinicName?: string
): string => {
  const schedule = readAppointments();
  const newId = `apt_${Date.now()}`;
  
  const newAppointment: AppointmentSlot = {
    id: newId,
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    patientName,
    reason,
    ...(phoneNumber && { phoneNumber }), // Only include phoneNumber if provided
    ...(clinicName && { clinicName }), // Only include clinicName if provided
  };
  
  schedule.appointments.push(newAppointment);
  writeAppointments(schedule);
  
  return newId;
};

/**
 * Check if a specific time slot is available
 * All clinics share the same schedule
 */
export const checkAvailability = (
  startTime: Date,
  endTime: Date
): CalendarAvailability => {
  const schedule = readAppointments();
  const busySlots: Array<{ start: Date; end: Date }> = [];
  
  // Check each appointment for conflicts
  for (const apt of schedule.appointments) {
    const aptStart = new Date(apt.startTime);
    const aptEnd = new Date(apt.endTime);
    
    // Check if requested slot overlaps with existing appointment
    const hasConflict =
      (startTime >= aptStart && startTime < aptEnd) ||
      (endTime > aptStart && endTime <= aptEnd) ||
      (startTime <= aptStart && endTime >= aptEnd);
    
    if (hasConflict) {
      busySlots.push({
        start: aptStart,
        end: aptEnd,
      });
    }
  }
  
  return {
    available: busySlots.length === 0,
    busySlots,
  };
};

/**
 * Find nearby available slots when requested time is unavailable
 * Also checks database for conflicts (if clinicId is provided)
 */
export const findNearbyAvailableSlots = async (
  requestedStart: Date,
  requestedEnd: Date,
  maxDays: number = 7,
  clinicId?: string
): Promise<NearbySlot[]> => {
  const schedule = readAppointments();
  const availableSlots: NearbySlot[] = [];
  
  // Parse business hours
  const [startHour, startMinute] = schedule.businessHours.start.split(':').map(Number);
  const [endHour, endMinute] = schedule.businessHours.end.split(':').map(Number);
  const businessDays = schedule.businessHours.days; // [1,2,3,4,5] = Mon-Fri
  const slotDuration = requestedEnd.getTime() - requestedStart.getTime();
  
  // If clinicId is provided, load database appointments for this clinic
  let dbAppointments: Array<{ startTime: Date; endTime: Date }> = [];
  if (clinicId) {
    try {
      const { Appointment } = require('../db/Appointment');
      const appointments = await Appointment.find({
        clinicId,
        status: { $in: ['pending', 'confirmed'] },
      }).select('startTime endTime').lean();
      
      dbAppointments = appointments.map((apt: any) => ({
        startTime: new Date(apt.startTime),
        endTime: new Date(apt.endTime),
      }));
      console.log(`[findNearbyAvailableSlots] Loaded ${dbAppointments.length} appointments from database for clinic ${clinicId}`);
    } catch (error: any) {
      console.error('[findNearbyAvailableSlots] Error loading database appointments:', error);
      // Continue without database check if it fails
    }
  }
  
  // Helper function to check if a slot conflicts with database appointments
  const hasDatabaseConflict = (slotStart: Date, slotEnd: Date): boolean => {
    if (!clinicId || dbAppointments.length === 0) return false;
    
    return dbAppointments.some(apt => {
      const hasConflict =
        (slotStart >= apt.startTime && slotStart < apt.endTime) ||
        (slotEnd > apt.startTime && slotEnd <= apt.endTime) ||
        (slotStart <= apt.startTime && slotEnd >= apt.endTime);
      return hasConflict;
    });
  };
  
  // Search for available slots in the next maxDays days
  const searchEnd = new Date(requestedStart);
  searchEnd.setDate(searchEnd.getDate() + maxDays);
  
  // Start from the requested time, then move to next slot (since requested time is taken)
  let current = new Date(requestedStart);
  // Round to nearest 30-minute slot
  const minutes = current.getMinutes();
  const roundedMinutes = minutes < 30 ? 0 : 30;
  current.setMinutes(roundedMinutes, 0, 0);
  
  // Move to next 30-minute slot (since the requested time is already taken)
  current.setMinutes(current.getMinutes() + schedule.businessHours.slotDuration);
  
  // If current time is past business hours, start from next day
  if (current.getHours() >= endHour || (current.getHours() === endHour && current.getMinutes() >= endMinute)) {
    current.setDate(current.getDate() + 1);
    current.setHours(startHour, startMinute, 0, 0);
  }
  
  while (current <= searchEnd && availableSlots.length < 10) {
    const dayOfWeek = current.getDay();
    const hour = current.getHours();
    const minute = current.getMinutes();
    
    // Only check business days
    if (businessDays.includes(dayOfWeek)) {
      // Only check business hours
      if (
        (hour > startHour || (hour === startHour && minute >= startMinute)) &&
        (hour < endHour || (hour === endHour && minute < endMinute))
      ) {
        const slotEnd = new Date(current.getTime() + slotDuration);
        
        // Check if slot conflicts with JSON appointments
        const jsonAvailability = checkAvailability(current, slotEnd);
        
        // Check if slot conflicts with database appointments
        const dbConflict = hasDatabaseConflict(current, slotEnd);
        
        if (jsonAvailability.available && !dbConflict) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const timeString = current.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
          
          availableSlots.push({
            startTime: new Date(current),
            endTime: slotEnd,
            dayName: dayNames[dayOfWeek],
            timeString,
          });
        }
      }
    }
    
    // Move to next slot (30 minutes)
    current.setMinutes(current.getMinutes() + schedule.businessHours.slotDuration);
    
    // If past business hours, move to next day
    if (current.getHours() >= endHour || (current.getHours() === endHour && current.getMinutes() >= endMinute)) {
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, startMinute, 0, 0);
    }
  }
  
  return availableSlots;
};
