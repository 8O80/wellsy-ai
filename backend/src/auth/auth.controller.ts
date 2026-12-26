import { Request, Response, NextFunction } from 'express';
import { signup, login } from './auth.service';
import { createError } from '../utils/errors';
import { AuthRequest } from './auth.middleware';
import { User } from '../db/User';

// Helper function to set authentication cookie with proper settings
function setAuthCookie(req: Request, res: Response, token: string): void {
  // Get host information
  const host = req.headers.host || req.get('host') || '';
  
  // Check if request is over HTTPS
  // Check req.secure (set by Express when trust proxy is enabled)
  // Check x-forwarded-proto header (set by proxies like Cloudflare)
  // For production, assume HTTPS if not explicitly HTTP
  const isSecure = req.secure || 
                   req.headers['x-forwarded-proto'] === 'https' || 
                   (process.env.NODE_ENV === 'production' && !host.includes('localhost'));
  
  // Determine cookie domain for cross-subdomain sharing
  // If API_DOMAIN is set, use it; otherwise try to extract from host
  let cookieDomain: string | undefined;
  
  if (process.env.API_DOMAIN) {
    // Use explicitly configured domain
    const domain = process.env.API_DOMAIN.replace(/^https?:\/\//, '').split(':')[0];
    cookieDomain = domain.startsWith('.') ? domain : `.${domain}`;
  } else {
    // Try to auto-detect: if host is api.wellsyai.ca, set domain to .wellsyai.ca
    // Match patterns like api.wellsyai.ca, api.example.com, etc.
    const subdomainMatch = host.match(/^([^.]+)\.(.+\.[^.]+)$/);
    if (subdomainMatch) {
      // Extract root domain (e.g., 'wellsyai.ca' from 'api.wellsyai.ca')
      const rootDomain = subdomainMatch[2];
      cookieDomain = `.${rootDomain}`;
    }
  }
  
  // For cross-origin cookies (different ports on localhost or different subdomains),
  // we need SameSite='none'. Modern browsers allow SameSite='none' with Secure=false
  // for localhost in development.
  // In production with HTTPS, we use Secure=true with SameSite='none'
  const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
  
  // For localhost development, use 'none' even without HTTPS (browsers allow this)
  // For production HTTPS with subdomains, use 'none' with Secure=true
  // For same-origin HTTP (rare), use 'lax'
  let sameSiteValue: 'strict' | 'lax' | 'none' = 'lax';
  let secureValue = isSecure;
  
  if (isLocalhost || isSecure) {
    // Cross-origin requests (different ports on localhost or HTTPS with different subdomains)
    sameSiteValue = 'none';
    // For localhost, browsers allow SameSite='none' with Secure=false
    // For production HTTPS, we need Secure=true
    secureValue = isSecure;
  }
  
  const cookieOptions: any = {
    httpOnly: true,
    secure: secureValue,
    sameSite: sameSiteValue,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/', // Ensure cookie is available for all paths
  };
  
  // Set domain if we determined one (for subdomain sharing)
  if (cookieDomain) {
    cookieOptions.domain = cookieDomain;
  }
  
  // Log cookie settings (always log in production for debugging)
  console.log('[Auth] Setting cookie with options:', {
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    domain: cookieOptions.domain || 'default (current domain)',
    path: cookieOptions.path,
    hasXForwardedProto: !!req.headers['x-forwarded-proto'],
    reqSecure: req.secure,
    host: host,
    isLocalhost: isLocalhost,
    nodeEnv: process.env.NODE_ENV,
  });
  
  res.cookie('token', token, cookieOptions);
}

export const signupController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, firstName, lastName, phoneNumber } = req.body;

    if (!email || !password) {
      throw createError(400, 'Email and password are required');
    }

    const result = await signup(email, password, firstName, lastName, phoneNumber);

    // Set httpOnly cookie with proper settings
    setAuthCookie(req, res, result.token);

    res.status(201).json({
      success: true,
      user: result.user,
    });
  } catch (error) {
    next(error);
  }
};

export const loginController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw createError(400, 'Email and password are required');
    }

    const result = await login(email, password);

    // Set httpOnly cookie with proper settings
    setAuthCookie(req, res, result.token);

    res.json({
      success: true,
      user: result.user,
    });
  } catch (error) {
    next(error);
  }
};

export const logoutController = (req: Request, res: Response) => {
  // Clear cookie with same options used when setting it
  const cookieOptions: any = { path: '/' };
  
  // Use same logic as setAuthCookie to determine domain
  let cookieDomain: string | undefined;
  if (process.env.API_DOMAIN) {
    const domain = process.env.API_DOMAIN.replace(/^https?:\/\//, '').split(':')[0];
    cookieDomain = domain.startsWith('.') ? domain : `.${domain}`;
  } else {
    const host = req.headers.host || req.get('host') || '';
    const subdomainMatch = host.match(/^([^.]+)\.(.+\.[^.]+)$/);
    if (subdomainMatch) {
      const rootDomain = subdomainMatch[2];
      cookieDomain = `.${rootDomain}`;
    }
  }
  
  if (cookieDomain) {
    cookieOptions.domain = cookieDomain;
  }
  
  res.clearCookie('token', cookieOptions);
  res.json({ success: true, message: 'Logged out successfully' });
};

export const getMeController = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const user = await User.findById(userId).select('email patientId').lean();
    
    if (!user) {
      throw createError(404, 'User not found');
    }

    res.json({
      success: true,
      user: {
        id: user._id.toString(),
        email: user.email,
        patientId: user.patientId,
      },
    });
  } catch (error) {
    next(error);
  }
};
