import { ConversationState } from '../db/Conversation';

// Red flag keywords and patterns for urgent medical situations
const RED_FLAGS = [
  // Chest pain / cardiac
  /chest pain/i,
  /heart attack/i,
  /cardiac arrest/i,
  /crushing chest/i,
  
  // Neurological emergencies
  /worst headache of (my )?life/i,
  /thunderclap headache/i,
  /sudden onset/i,
  /severe headache/i,
  /stroke/i,
  /seizure/i,
  /unconscious/i,
  /passed out/i,
  /fainted/i,
  
  // Neurological symptoms
  /weakness/i,
  /numbness/i,
  /paralysis/i,
  /confusion/i,
  /disoriented/i,
  /can't speak/i,
  /slurred speech/i,
  
  // Respiratory
  /trouble breathing/i,
  /can't breathe/i,
  /shortness of breath/i,
  /choking/i,
  /suffocating/i,
  
  // Trauma
  /severe bleeding/i,
  /uncontrolled bleeding/i,
  /major trauma/i,
  /head injury/i,
  
  // Mental health crisis
  /suicidal/i,
  /want to die/i,
  /kill myself/i,
  /self harm/i,
  
  // Other urgent
  /severe pain/i,
  /excruciating/i,
  /emergency/i,
  /urgent/i,
];

export const checkRedFlags = (text: string): boolean => {
  const lowerText = text.toLowerCase();
  return RED_FLAGS.some(pattern => pattern.test(lowerText));
};

export const getSafetyMessage = (): string => {
  return `🚨 **URGENT MEDICAL SITUATION DETECTED**

Based on your symptoms, this appears to be a medical emergency. Please:

1. **Call 911 immediately** or go to your nearest emergency room
2. Do NOT wait for an appointment
3. If you're experiencing:
   - Chest pain or pressure
   - Severe difficulty breathing
   - Signs of stroke (sudden weakness, confusion, speech problems)
   - Severe trauma or bleeding
   - Suicidal thoughts

**This is not something that can wait for a scheduled appointment.**

If you're unsure, it's always better to seek immediate medical attention. Your health and safety are the top priority.

I cannot proceed with booking an appointment in this situation. Please seek emergency care now.`;
};

export const canTransition = (
  currentState: ConversationState,
  nextState: ConversationState
): boolean => {
  // Safety urgent is terminal
  if (currentState === 'SAFETY_URGENT') {
    return false;
  }

  // Define allowed transitions
  const transitions: Record<ConversationState, ConversationState[]> = {
    ONBOARDING: ['INTAKE', 'GET_LOCATION', 'SHOW_CLINICS'], // Allow voice mode to skip directly to location/clinics
    INTAKE: ['TRIAGE', 'RECOMMEND_APPOINTMENT', 'SAFETY_URGENT'], // Allow direct transition to booking
    TRIAGE: ['INTAKE', 'RECOMMEND_APPOINTMENT', 'SAFETY_URGENT'],
    RECOMMEND_APPOINTMENT: ['GET_LOCATION', 'SHOW_CLINICS', 'SAFETY_URGENT'], // Allow direct to SHOW_CLINICS if location already resolved
    GET_LOCATION: ['SHOW_CLINICS', 'SAFETY_URGENT'],
    SHOW_CLINICS: ['GET_AVAILABILITY', 'SAFETY_URGENT'],
    GET_AVAILABILITY: ['CONFIRM_SLOT', 'SAFETY_URGENT'],
    CONFIRM_SLOT: ['CONFIRMED', 'SAFETY_URGENT'],
    CONFIRMED: [], // Terminal state
    SAFETY_URGENT: [], // Terminal state
  };

  const allowed = transitions[currentState] || [];
  return allowed.includes(nextState);
};
