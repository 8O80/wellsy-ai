import { Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth.service';
import { createError } from '../utils/errors';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Debug logging (only in development)
    if (process.env.NODE_ENV !== 'production') {
      console.log('[Auth] Request headers:', {
        origin: req.headers.origin,
        host: req.headers.host,
        cookie: req.headers.cookie ? 'present' : 'missing',
        cookies: Object.keys(req.cookies || {}),
      });
    }

    // Try to get token from cookie first (httpOnly)
    let token = req.cookies?.token;

    // Fallback to Authorization header
    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      console.warn('[Auth] No token found in request');
      throw createError(401, 'Authentication required');
    }

    const payload = verifyToken(token);
    req.userId = payload.userId;
    req.userEmail = payload.email;

    next();
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      return next(error);
    }
    console.error('[Auth] Token verification failed:', error);
    next(createError(401, 'Invalid authentication token'));
  }
};
