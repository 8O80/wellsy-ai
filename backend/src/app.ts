import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { AppError } from './utils/errors';

const app: Express = express();

// Middleware
// CORS configuration - support multiple origins
const allowedOrigins = process.env.FRONTEND_URL 
  ? process.env.FRONTEND_URL.split(',').map(url => url.trim())
  : ['http://localhost:3000','https://wellsyai.ca','http://wellsyai.ca','https://www.wellsyai.ca','https://api.wellsyai.ca','http://api.wellsyai.ca'];

// Add localhost for development if not already included
if (!allowedOrigins.includes('http://localhost:3000')) {
  allowedOrigins.push('http://localhost:3000');
}

// Normalize origins - add both HTTP and HTTPS versions if only one is specified
const normalizedOrigins: string[] = [];
allowedOrigins.forEach(origin => {
  normalizedOrigins.push(origin);
  // If HTTPS, also allow HTTP version
  if (origin.startsWith('https://')) {
    const httpVersion = origin.replace('https://', 'http://');
    if (!normalizedOrigins.includes(httpVersion)) {
      normalizedOrigins.push(httpVersion);
    }
  }
  // If HTTP, also allow HTTPS version
  if (origin.startsWith('http://') && !origin.includes('localhost')) {
    const httpsVersion = origin.replace('http://', 'https://');
    if (!normalizedOrigins.includes(httpsVersion)) {
      normalizedOrigins.push(httpsVersion);
    }
  }
});

console.log('[CORS] Allowed origins:', normalizedOrigins);

// CORS configuration with explicit preflight handling
// CORS middleware with detailed logging
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    console.log('[CORS] Preflight request:', {
      origin: req.headers.origin,
      'access-control-request-method': req.headers['access-control-request-method'],
      'access-control-request-headers': req.headers['access-control-request-headers'],
    });
  }
  next();
});

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, Postman, or same-origin requests)
    if (!origin) {
      return callback(null, true);
    }
    
    // Check if the origin is in the allowed list (exact match)
    if (normalizedOrigins.includes(origin)) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[CORS] Allowing origin (exact match): ${origin}`);
      }
      callback(null, true);
      return;
    }
    
    // Also check if origin matches any allowed origin (case-insensitive, protocol-agnostic)
    const originLower = origin.toLowerCase();
    const isAllowed = normalizedOrigins.some(allowed => {
      const allowedLower = allowed.toLowerCase();
      // Exact match
      if (allowedLower === originLower) return true;
      // Protocol-agnostic match (http vs https)
      const allowedWithoutProtocol = allowedLower.replace(/^https?:\/\//, '');
      const originWithoutProtocol = originLower.replace(/^https?:\/\//, '');
      return allowedWithoutProtocol === originWithoutProtocol;
    });
    
    if (isAllowed) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[CORS] Allowing origin (matched): ${origin}`);
      }
      callback(null, true);
    } else {
      // In development, be more permissive
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[CORS] Allowing origin in development: ${origin}`);
        callback(null, true);
      } else {
        console.warn(`[CORS] Blocked origin: ${origin} (allowed: ${normalizedOrigins.join(', ')})`);
        callback(new Error('Not allowed by CORS'));
      }
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Cookie'],
  exposedHeaders: ['Content-Type', 'Set-Cookie'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
}));
// Trust proxy - important for Cloudflare Tunnel to get correct headers
app.set('trust proxy', 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true })); // For Twilio webhook form data
app.use(cookieParser());

// Routes
import authRoutes from './routes/auth.routes';
import chatRoutes from './routes/chat.routes';
import profileRoutes from './routes/profile.routes';
import clinicsRoutes from './routes/clinics.routes';
import appointmentsRoutes from './routes/appointments.routes';
import voiceRoutes from './routes/voice.routes';
import phoneRoutes from './routes/phone.routes';
import mockRoutes from './routes/mock.routes';

app.use('/auth', authRoutes);
app.use('/chat', chatRoutes);
app.use('/profile', profileRoutes);
app.use('/clinics', clinicsRoutes);
app.use('/appointments', appointmentsRoutes);
app.use('/voice', voiceRoutes);
app.use('/phone', phoneRoutes);
app.use('/mock', mockRoutes);

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err: Error | AppError, req: Request, res: Response, next: NextFunction) => {
  // Check if this is a Twilio webhook request (phone routes)
  const isTwilioRequest = req.path.startsWith('/phone/');
  
  if (isTwilioRequest) {
    // For Twilio requests, always return TwiML, never JSON
    console.error('[Phone] Error in Twilio webhook:', err);
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">I'm sorry, an application error occurred. Please try calling again.</Say>
  <Hangup/>
</Response>`;
    res.type('text/xml');
    return res.status(500).send(twiml);
  }
  
  // For non-Twilio requests, return JSON
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
    });
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

export default app;
