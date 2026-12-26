import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

// Initialize OAuth2 client
const getOAuth2Client = (): OAuth2Client => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8000/auth/google/callback';

  if (!clientId || !clientSecret) {
    throw new Error('Google Calendar credentials not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET');
  }

  return new OAuth2Client(clientId, clientSecret, redirectUri);
};

// Get calendar service with refresh token
const getCalendarService = async (refreshToken: string) => {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  // Refresh the access token
  await oauth2Client.refreshAccessToken();

  return google.calendar({ version: 'v3', auth: oauth2Client });
};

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

/**
 * Check if a specific time slot is available in Google Calendar
 */
export const checkCalendarAvailability = async (
  calendarEmail: string,
  refreshToken: string,
  startTime: Date,
  endTime: Date
): Promise<CalendarAvailability> => {
  try {
    const calendar = await getCalendarService(refreshToken);

    // Query freebusy to check availability
    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: startTime.toISOString(),
        timeMax: endTime.toISOString(),
        items: [{ id: calendarEmail }],
      },
    });

    const busyPeriods = response.data.calendars?.[calendarEmail]?.busy || [];
    const busySlots = busyPeriods.map((period) => ({
      start: new Date(period.start || ''),
      end: new Date(period.end || ''),
    }));

    // Check if requested slot overlaps with any busy period
    const hasConflict = busySlots.some((busy) => {
      return (
        (startTime >= busy.start && startTime < busy.end) ||
        (endTime > busy.start && endTime <= busy.end) ||
        (startTime <= busy.start && endTime >= busy.end)
      );
    });

    return {
      available: !hasConflict,
      busySlots,
    };
  } catch (error: any) {
    console.error('Error checking calendar availability:', error);
    throw new Error(`Failed to check calendar availability: ${error.message}`);
  }
};

/**
 * Find nearby available slots when requested time is unavailable
 */
export const findNearbyAvailableSlots = async (
  calendarEmail: string,
  refreshToken: string,
  requestedStart: Date,
  requestedEnd: Date,
  maxDays: number = 7
): Promise<NearbySlot[]> => {
  try {
    const calendar = await getCalendarService(refreshToken);

    // Search for available slots in the next maxDays days
    const searchEnd = new Date(requestedStart);
    searchEnd.setDate(searchEnd.getDate() + maxDays);

    // Get busy periods for the search range
    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: requestedStart.toISOString(),
        timeMax: searchEnd.toISOString(),
        items: [{ id: calendarEmail }],
      },
    });

    const busyPeriods = response.data.calendars?.[calendarEmail]?.busy || [];
    const busySlots = busyPeriods.map((period) => ({
      start: new Date(period.start || ''),
      end: new Date(period.end || ''),
    }));

    // Generate potential slots (every 30 minutes, 9 AM - 5 PM, weekdays only)
    const potentialSlots: NearbySlot[] = [];
    const slotDuration = requestedEnd.getTime() - requestedStart.getTime(); // Duration in ms

    let current = new Date(requestedStart);
    current.setHours(9, 0, 0, 0); // Start from 9 AM

    while (current <= searchEnd && potentialSlots.length < 10) {
      const dayOfWeek = current.getDay();
      
      // Only check weekdays (Mon-Fri)
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        const hour = current.getHours();
        
        // Only check business hours (9 AM - 5 PM)
        if (hour >= 9 && hour < 17) {
          const slotEnd = new Date(current.getTime() + slotDuration);
          
          // Check if slot conflicts with busy periods
          const hasConflict = busySlots.some((busy) => {
            return (
              (current >= busy.start && current < busy.end) ||
              (slotEnd > busy.start && slotEnd <= busy.end) ||
              (current <= busy.start && slotEnd >= busy.end)
            );
          });

          if (!hasConflict) {
            const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const timeString = current.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            });

            potentialSlots.push({
              startTime: new Date(current),
              endTime: slotEnd,
              dayName: dayNames[dayOfWeek],
              timeString,
            });
          }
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

    return potentialSlots;
  } catch (error: any) {
    console.error('Error finding nearby slots:', error);
    throw new Error(`Failed to find nearby slots: ${error.message}`);
  }
};

/**
 * Create a calendar event for an appointment
 */
export const createCalendarEvent = async (
  calendarEmail: string,
  refreshToken: string,
  appointmentDetails: {
    patientName: string;
    patientPhone: string;
    startTime: Date;
    endTime: Date;
    clinicName: string;
    clinicAddress: string;
    reasonSummary?: string;
  }
): Promise<string> => {
  try {
    const calendar = await getCalendarService(refreshToken);

    const event = {
      summary: `Appointment: ${appointmentDetails.patientName}`,
      description: `Patient: ${appointmentDetails.patientName}\nPhone: ${appointmentDetails.patientPhone}\nClinic: ${appointmentDetails.clinicName}\nAddress: ${appointmentDetails.clinicAddress}${appointmentDetails.reasonSummary ? `\nReason: ${appointmentDetails.reasonSummary}` : ''}`,
      start: {
        dateTime: appointmentDetails.startTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      end: {
        dateTime: appointmentDetails.endTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      attendees: [
        {
          email: calendarEmail,
        },
      ],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 }, // 1 day before
          { method: 'popup', minutes: 30 }, // 30 minutes before
        ],
      },
    };

    const response = await calendar.events.insert({
      calendarId: calendarEmail,
      requestBody: event,
    });

    return response.data.id || '';
  } catch (error: any) {
    console.error('Error creating calendar event:', error);
    throw new Error(`Failed to create calendar event: ${error.message}`);
  }
};

/**
 * Delete a calendar event
 */
export const deleteCalendarEvent = async (
  calendarEmail: string,
  refreshToken: string,
  eventId: string
): Promise<void> => {
  try {
    const calendar = await getCalendarService(refreshToken);
    await calendar.events.delete({
      calendarId: calendarEmail,
      eventId,
    });
  } catch (error: any) {
    console.error('Error deleting calendar event:', error);
    throw new Error(`Failed to delete calendar event: ${error.message}`);
  }
};
