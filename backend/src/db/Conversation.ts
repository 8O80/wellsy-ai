import mongoose, { Schema, Document } from 'mongoose';

export type ConversationState =
  | 'ONBOARDING'
  | 'INTAKE'
  | 'TRIAGE'
  | 'RECOMMEND_APPOINTMENT'
  | 'GET_LOCATION'
  | 'SHOW_CLINICS'
  | 'GET_AVAILABILITY'
  | 'CONFIRM_SLOT'
  | 'CONFIRMED'
  | 'SAFETY_URGENT';

export interface IMessage {
  role: 'user' | 'assistant' | 'system';
  text: string;
  extracted?: {
    toolCalls?: Array<{
      name: string;
      args: any;
      result?: any;
    }>;
  };
  createdAt: Date;
}

export interface IConversation extends Document {
  userId: mongoose.Types.ObjectId;
  state: ConversationState;
  channel: 'web' | 'voice';
  messages: IMessage[];
  context?: {
    intakeData?: any;
    location?: { lat: number; lng: number; postalCode?: string };
    selectedClinicId?: string;
    selectedSlot?: { startTime: Date; endTime: Date };
  };
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    state: {
      type: String,
      enum: [
        'ONBOARDING',
        'INTAKE',
        'TRIAGE',
        'RECOMMEND_APPOINTMENT',
        'GET_LOCATION',
        'SHOW_CLINICS',
        'GET_AVAILABILITY',
        'CONFIRM_SLOT',
        'CONFIRMED',
        'SAFETY_URGENT',
      ],
      default: 'ONBOARDING',
    },
    channel: {
      type: String,
      enum: ['web', 'voice'],
      default: 'web',
    },
    messages: [
      {
        role: {
          type: String,
          enum: ['user', 'assistant', 'system'],
          required: true,
        },
        text: {
          type: String,
          required: true,
        },
        extracted: {
          toolCalls: [
            {
              name: String,
              args: Schema.Types.Mixed,
              result: Schema.Types.Mixed,
            },
          ],
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    context: {
      type: Schema.Types.Mixed,
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Conversation = mongoose.model<IConversation>('Conversation', ConversationSchema);
