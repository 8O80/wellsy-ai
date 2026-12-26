import { z } from 'zod';

export const ExtractIntakeSchema = z.object({
  symptoms: z.array(z.string()).optional(),
  severity: z.enum(['mild', 'moderate', 'severe']).optional(),
  duration: z.string().optional(),
  onset: z.enum(['sudden', 'gradual']).optional(),
  location: z.string().optional(),
  triggers: z.array(z.string()).optional(),
  previousOccurrence: z.boolean().optional(),
  medications: z.array(z.string()).optional(),
  allergies: z.array(z.string()).optional(),
});

export type ExtractIntakeResult = z.infer<typeof ExtractIntakeSchema>;

export const extractIntake = async (text: string): Promise<ExtractIntakeResult> => {
  // This is a simplified extraction - in production, you'd use NLP or LLM
  // For now, return a structured format that can be filled by the LLM
  
  // Basic keyword extraction
  const lowerText = text.toLowerCase();
  
  const result: ExtractIntakeResult = {};
  
  // Extract severity keywords
  if (lowerText.includes('severe') || lowerText.includes('very bad') || lowerText.includes('extreme')) {
    result.severity = 'severe';
  } else if (lowerText.includes('moderate') || lowerText.includes('medium')) {
    result.severity = 'moderate';
  } else if (lowerText.includes('mild') || lowerText.includes('slight')) {
    result.severity = 'mild';
  }
  
  // Extract duration patterns
  const durationMatch = text.match(/(\d+)\s*(day|days|week|weeks|month|months|hour|hours)/i);
  if (durationMatch) {
    result.duration = durationMatch[0];
  }
  
  // Extract onset
  if (lowerText.includes('sudden') || lowerText.includes('all of a sudden')) {
    result.onset = 'sudden';
  } else if (lowerText.includes('gradual') || lowerText.includes('slowly')) {
    result.onset = 'gradual';
  }
  
  // Extract common symptoms
  const symptomKeywords = [
    'headache', 'pain', 'fever', 'cough', 'nausea', 'dizziness',
    'fatigue', 'rash', 'swelling', 'bleeding', 'shortness of breath'
  ];
  const foundSymptoms = symptomKeywords.filter(keyword => lowerText.includes(keyword));
  if (foundSymptoms.length > 0) {
    result.symptoms = foundSymptoms;
  }
  
  return result;
};
