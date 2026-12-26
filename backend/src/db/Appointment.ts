import mongoose, { Schema, Document } from 'mongoose';

export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface IAppointment extends Document {
  userId: mongoose.Types.ObjectId;
  clinicId: mongoose.Types.ObjectId;
  startTime: Date;
  endTime: Date;
  status: AppointmentStatus;
  reasonSummary: string; // Safe summary, not full transcript
  calendarEventId?: string; // Google Calendar event ID
  createdAt: Date;
  updatedAt: Date;
}

const AppointmentSchema = new Schema<IAppointment>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    clinicId: {
      type: Schema.Types.ObjectId,
      ref: 'Clinic',
      required: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
    },
    reasonSummary: {
      type: String,
      required: true,
    },
    calendarEventId: String, // Google Calendar event ID
  },
  {
    timestamps: true,
  }
);

AppointmentSchema.index({ userId: 1, startTime: -1 });
AppointmentSchema.index({ clinicId: 1, startTime: 1 });

export const Appointment = mongoose.model<IAppointment>('Appointment', AppointmentSchema);
