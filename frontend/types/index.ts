// Backend-driven UI hints - array of strings
export type UIHintType = 
  | "CLINIC_LIST"
  | "SLOT_PICKER"
  | "CONFIRM_APPOINTMENT"
  | "SAFETY_URGENT"
  | "ACTION_CHIPS";

export interface Clinic {
  _id?: string;
  id: string;
  placeId?: string;
  name: string;
  address: string;
  location?: {
    lat: number;
    lng: number;
  };
  rating?: number;
  phoneNumber?: string;
  website?: string;
  types?: string[];
  distance?: number;
  openingHours?: {
    weekday_text?: string[];
    [key: string]: any;
  } | string;
}

export interface TimeSlot {
  startTime: string; // ISO date string
  endTime: string; // ISO date string
  available: boolean;
}

export interface Appointment {
  _id?: string;
  id: string;
  clinic: {
    _id: string;
    name: string;
    address: string;
    phoneNumber?: string;
  };
  startTime: string; // ISO date string
  endTime: string; // ISO date string
  status: "pending" | "confirmed" | "cancelled" | "completed";
  reasonSummary?: string;
  confirmation?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  audioUrl?: string;
}

export interface ChatState {
  conversationId: string | null;
  messages: Message[];
  assistantAudioQueue: string[];
  uiHints: UIHint[];
  loading: boolean;
  streamingText: string;
}

export interface UserProfile {
  _id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  age?: number;
  dateOfBirth?: string;
  phoneNumber?: string;
  allergies?: string[];
  medications?: string[];
  medicalHistory?: string[];
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  memorySummary?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  email: string;
  patientId?: string;
}
