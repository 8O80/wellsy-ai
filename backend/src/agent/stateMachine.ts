import { ConversationState } from '../db/Conversation';
import { canTransition } from '../utils/safety';

export class StateMachine {
  static validateTransition(
    currentState: ConversationState,
    nextState: ConversationState
  ): boolean {
    return canTransition(currentState, nextState);
  }

  static getNextState(
    currentState: ConversationState,
    action: string,
    hasRedFlags: boolean
  ): ConversationState {
    // Safety check first
    if (hasRedFlags) {
      return 'SAFETY_URGENT';
    }

    // Normal flow transitions
    switch (currentState) {
      case 'ONBOARDING':
        return 'INTAKE';
      
      case 'INTAKE':
        if (action === 'complete_intake') {
          return 'TRIAGE';
        }
        if (action === 'recommend_appointment' || action === 'user_wants_appointment') {
          return 'RECOMMEND_APPOINTMENT';
        }
        return 'INTAKE';
      
      case 'TRIAGE':
        if (action === 'recommend_appointment') {
          return 'RECOMMEND_APPOINTMENT';
        }
        if (action === 'need_more_info') {
          return 'INTAKE';
        }
        return 'TRIAGE';
      
      case 'RECOMMEND_APPOINTMENT':
        if (action === 'get_location') {
          return 'GET_LOCATION';
        }
        return 'RECOMMEND_APPOINTMENT';
      
      case 'GET_LOCATION':
        if (action === 'location_provided') {
          return 'SHOW_CLINICS';
        }
        return 'GET_LOCATION';
      
      case 'SHOW_CLINICS':
        if (action === 'clinic_selected') {
          return 'GET_AVAILABILITY';
        }
        return 'SHOW_CLINICS';
      
      case 'GET_AVAILABILITY':
        if (action === 'slot_selected') {
          return 'CONFIRM_SLOT';
        }
        return 'GET_AVAILABILITY';
      
      case 'CONFIRM_SLOT':
        if (action === 'confirmed') {
          return 'CONFIRMED';
        }
        return 'CONFIRM_SLOT';
      
      case 'CONFIRMED':
        return 'CONFIRMED'; // Terminal
      
      case 'SAFETY_URGENT':
        return 'SAFETY_URGENT'; // Terminal
      
      default:
        return currentState;
    }
  }

  static getUIHints(state: ConversationState): string[] {
    const hints: Record<ConversationState, string[]> = {
      ONBOARDING: ['ACTION_CHIPS'],
      INTAKE: ['ACTION_CHIPS'],
      TRIAGE: [],
      RECOMMEND_APPOINTMENT: ['ACTION_CHIPS'],
      GET_LOCATION: ['ACTION_CHIPS'],
      SHOW_CLINICS: ['CLINIC_LIST'],
      GET_AVAILABILITY: ['SLOT_PICKER'],
      CONFIRM_SLOT: ['CONFIRM_APPOINTMENT'],
      CONFIRMED: [],
      SAFETY_URGENT: ['SAFETY_URGENT'],
    };

    return hints[state] || [];
  }
}
