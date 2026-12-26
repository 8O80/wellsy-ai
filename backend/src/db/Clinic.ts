import mongoose, { Schema, Document } from 'mongoose';

export interface IClinic extends Document {
  googlePlaceId?: string;
  name: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  phoneNumber?: string;
  website?: string;
  rating?: number;
  types?: string[];
  isActive: boolean;
  calendarEmail?: string; // Google Calendar email for the clinic
  googleRefreshToken?: string; // OAuth refresh token for Google Calendar access
  createdAt: Date;
  updatedAt: Date;
}

const ClinicSchema = new Schema<IClinic>(
  {
    googlePlaceId: String,
    name: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    location: {
      lat: {
        type: Number,
        required: true,
      },
      lng: {
        type: Number,
        required: true,
      },
    },
    phoneNumber: String,
    website: String,
    rating: Number,
    types: [String],
    isActive: {
      type: Boolean,
      default: true,
    },
    calendarEmail: String, // Google Calendar email
    googleRefreshToken: String, // OAuth refresh token
  },
  {
    timestamps: true,
  }
);

ClinicSchema.index({ location: '2dsphere' });

export const Clinic = mongoose.model<IClinic>('Clinic', ClinicSchema);
