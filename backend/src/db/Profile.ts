import mongoose, { Schema, Document } from 'mongoose';

export interface IProfile extends Document {
  userId: mongoose.Types.ObjectId;
  firstName?: string;
  lastName?: string;
  age?: number;
  dateOfBirth?: Date;
  phoneNumber?: string;
  allergies?: string[];
  medications?: string[];
  medicalHistory?: string[];
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  memorySummary?: string; // AI-generated summary
  createdAt: Date;
  updatedAt: Date;
}

const ProfileSchema = new Schema<IProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    firstName: String,
    lastName: String,
    age: Number,
    dateOfBirth: Date,
    phoneNumber: String,
    allergies: [String],
    medications: [String],
    medicalHistory: [String],
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String,
    },
    memorySummary: String,
  },
  {
    timestamps: true,
  }
);

export const Profile = mongoose.model<IProfile>('Profile', ProfileSchema);
