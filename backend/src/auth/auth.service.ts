import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../db/User';
import { Profile } from '../db/Profile';
import { createError } from '../utils/errors';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface AuthTokens {
  token: string;
  expiresIn: string;
}

export interface UserPayload {
  userId: string;
  email: string;
}

export const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
};

export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

export const generateToken = (payload: UserPayload): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const verifyToken = (token: string): UserPayload => {
  try {
    return jwt.verify(token, JWT_SECRET) as UserPayload;
  } catch (error) {
    throw createError(401, 'Invalid or expired token');
  }
};

// Generate unique patient ID
const generatePatientId = async (): Promise<string> => {
  let patientId: string;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 100;

  while (!isUnique && attempts < maxAttempts) {
    // Generate random 5-digit number starting from 00434
    // Range: 00434 to 99999 (ensuring it starts with 00434 as minimum)
    const randomNum = Math.floor(Math.random() * (99999 - 434 + 1)) + 434;
    const paddedNum = randomNum.toString().padStart(5, '0');
    patientId = `#CR-${paddedNum}`;

    // Check if patient ID already exists
    const existingUser = await User.findOne({ patientId });
    if (!existingUser) {
      isUnique = true;
    }
    attempts++;
  }

  if (!isUnique) {
    // Fallback: use timestamp-based ID with minimum 00434
    const timestamp = Date.now().toString().slice(-5);
    const num = parseInt(timestamp);
    const fallbackNum = num < 434 ? 434 + Math.floor(Math.random() * 100) : num;
    const paddedNum = fallbackNum.toString().padStart(5, '0');
    patientId = `#CR-${paddedNum}`;
  }

  return patientId!;
};

export const signup = async (
  email: string,
  password: string,
  firstName?: string,
  lastName?: string,
  phoneNumber?: string
) => {
  // Check if user exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw createError(400, 'User already exists');
  }

  // Validate password
  if (password.length < 8) {
    throw createError(400, 'Password must be at least 8 characters');
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Generate unique patient ID
  const patientId = await generatePatientId();

  // Create user
  const user = await User.create({
    email: email.toLowerCase(),
    passwordHash,
    patientId,
  });

  // Create profile with user information
  await Profile.create({
    userId: user._id,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    phoneNumber: phoneNumber || undefined,
  });

  // Generate token
  const token = generateToken({
    userId: user._id.toString(),
    email: user.email,
  });

  return {
    user: {
      id: user._id.toString(),
      email: user.email,
      patientId: user.patientId,
    },
    token,
  };
};

export const login = async (email: string, password: string) => {
  // Find user
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    throw createError(401, 'Invalid email or password');
  }

  // Verify password
  const isValid = await comparePassword(password, user.passwordHash);
  if (!isValid) {
    throw createError(401, 'Invalid email or password');
  }

  // Generate token
  const token = generateToken({
    userId: user._id.toString(),
    email: user.email,
  });

  return {
    user: {
      id: user._id.toString(),
      email: user.email,
    },
    token,
  };
};
