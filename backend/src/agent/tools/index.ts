import { z } from 'zod';
import { extractIntake, ExtractIntakeSchema } from './extractIntake';
import { triage } from './triage';
import { resolveLocationTool } from './resolveLocation';
import { searchClinicsTool } from './searchClinics';
import { getAvailabilityTool } from './getAvailability';
import { rankSlots } from './rankSlots';
import { createAppointmentTool } from './createAppointment';
import { updateMemoryTool } from './updateMemory';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: z.ZodSchema;
  handler: (args: any) => Promise<any>;
}

export const tools: ToolDefinition[] = [
  {
    name: 'extract_intake',
    description: 'Extract structured symptom and health information from user text',
    parameters: z.object({
      text: z.string().describe('User message text to extract information from'),
    }),
    handler: async (args) => {
      return extractIntake(args.text);
    },
  },
  {
    name: 'triage',
    description: 'Assess urgency and determine if appointment is recommended based on intake data',
    parameters: ExtractIntakeSchema,
    handler: async (args) => {
      return triage(args);
    },
  },
  {
    name: 'resolve_location',
    description: 'Resolve a location from postal code, address, or coordinates',
    parameters: z.object({
      postalCode: z.string().optional(),
      address: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    }),
    handler: resolveLocationTool,
  },
  {
    name: 'search_clinics',
    description: 'Search for nearby clinics based on latitude and longitude',
    parameters: z.object({
      lat: z.number().describe('Latitude'),
      lng: z.number().describe('Longitude'),
      radius: z.number().optional().describe('Search radius in meters (default: 5000)'),
    }),
    handler: searchClinicsTool,
  },
  {
    name: 'get_availability',
    description: 'Get available appointment slots for a clinic within a date range',
    parameters: z.object({
      clinicId: z.string().describe('Clinic ID'),
      from: z.string().describe('Start date (ISO string)'),
      to: z.string().describe('End date (ISO string)'),
    }),
    handler: async (args) => {
      return getAvailabilityTool({
        clinicId: args.clinicId,
        from: new Date(args.from),
        to: new Date(args.to),
      });
    },
  },
  {
    name: 'rank_slots',
    description: 'Rank available time slots by preference (morning, afternoon, etc.)',
    parameters: z.object({
      slots: z.array(z.any()).describe('Array of time slots'),
      preferences: z
        .object({
          preferMorning: z.boolean().optional(),
          preferAfternoon: z.boolean().optional(),
          preferWeekday: z.boolean().optional(),
        })
        .optional(),
    }),
    handler: async (args) => {
      return rankSlots(args.slots, args.preferences);
    },
  },
  {
    name: 'create_appointment',
    description: 'Create a new appointment booking. Checks Google Calendar availability and books if available, or suggests alternatives. IMPORTANT: slot must be an object with startTime and endTime as ISO date strings (e.g., "2024-01-26T11:00:00Z").',
    parameters: z.object({
      userId: z.string().describe('User ID'),
      clinicId: z.string().describe('Clinic ID'),
      slot: z
        .object({
          startTime: z.string().describe('Start time as ISO 8601 string (e.g., "2024-01-26T11:00:00Z")'),
          endTime: z.string().describe('End time as ISO 8601 string (e.g., "2024-01-26T11:30:00Z")'),
        })
        .describe('Time slot object with startTime and endTime as ISO strings'),
      reasonSummary: z.string().describe('Safe summary of appointment reason'),
      acceptAlternative: z.boolean().optional().describe('If true, user accepted an alternative slot'),
    }),
    handler: async (args) => {
      // Ensure slot is properly formatted
      let slot = args.slot;
      if (typeof slot === 'string' || !slot || !slot.startTime) {
        throw new Error('slot must be an object with startTime and endTime as ISO strings. Received: ' + JSON.stringify(slot));
      }

      return createAppointmentTool({
        userId: args.userId,
        clinicId: args.clinicId,
        slot: {
          startTime: new Date(slot.startTime),
          endTime: new Date(slot.endTime),
        },
        reasonSummary: args.reasonSummary,
        acceptAlternative: args.acceptAlternative,
      });
    },
  },
  {
    name: 'update_memory',
    description: 'Update user memory summary with session information',
    parameters: z.object({
      userId: z.string().describe('User ID'),
      sessionSummary: z.string().describe('Summary of conversation session'),
    }),
    handler: updateMemoryTool,
  },
];

export const executeTool = async (toolName: string, args: any): Promise<any> => {
  const tool = tools.find((t) => t.name === toolName);
  if (!tool) {
    throw new Error(`Tool ${toolName} not found`);
  }

  // Validate args with zod schema
  const validatedArgs = tool.parameters.parse(args);
  
  // Execute tool
  return tool.handler(validatedArgs);
};
