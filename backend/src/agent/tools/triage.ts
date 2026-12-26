import { ExtractIntakeResult } from './extractIntake';

export interface TriageResult {
  urgency: 'low' | 'medium' | 'high' | 'urgent';
  appointmentRecommended: boolean;
  reasoning: string;
}

export const triage = async (intake: ExtractIntakeResult): Promise<TriageResult> => {
  // Simple triage logic - in production, use more sophisticated rules or ML model
  
  let urgency: 'low' | 'medium' | 'high' | 'urgent' = 'low';
  let appointmentRecommended = false;
  let reasoning = '';
  
  // Check severity
  if (intake.severity === 'severe') {
    urgency = 'high';
    appointmentRecommended = true;
    reasoning = 'Severe symptoms require medical evaluation';
  } else if (intake.severity === 'moderate') {
    urgency = 'medium';
    appointmentRecommended = true;
    reasoning = 'Moderate symptoms should be evaluated by a healthcare provider';
  } else if (intake.severity === 'mild') {
    urgency = 'low';
    appointmentRecommended = true;
    reasoning = 'Mild symptoms can be evaluated during a routine appointment';
  }
  
  // Check duration - longer duration might indicate need for evaluation
  if (intake.duration) {
    const durationLower = intake.duration.toLowerCase();
    if (durationLower.includes('week') || durationLower.includes('month')) {
      appointmentRecommended = true;
      if (!reasoning) {
        reasoning = 'Persistent symptoms warrant medical evaluation';
      }
    }
  }
  
  // Check for concerning symptoms
  const concerningSymptoms = ['fever', 'bleeding', 'shortness of breath', 'chest pain'];
  const hasConcerning = intake.symptoms?.some(s => 
    concerningSymptoms.some(cs => s.toLowerCase().includes(cs))
  );
  
  if (hasConcerning) {
    urgency = 'high';
    appointmentRecommended = true;
    reasoning = 'Concerning symptoms detected - medical evaluation recommended';
  }
  
  // Default: recommend appointment if we have any intake data
  if (!appointmentRecommended && (intake.symptoms?.length || intake.severity)) {
    appointmentRecommended = true;
    reasoning = 'Symptoms should be evaluated by a healthcare provider';
  }
  
  return {
    urgency,
    appointmentRecommended,
    reasoning,
  };
};
