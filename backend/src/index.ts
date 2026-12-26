// Load environment variables FIRST, before any other imports
import dotenv from 'dotenv';
import path from 'path';

// Load .env file from the back-end directory
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Also try loading from current working directory (for development)
if (!process.env.GOOGLE_MAPS_API_KEY && !process.env.OPENROUTER_API_KEY) {
  dotenv.config(); // Fallback to default .env location
}

import { connectDatabase } from './config/database';
import app from './app';

const PORT = process.env.PORT || 8000;

// Connect to database
connectDatabase()
  .then(() => {
    // Start server
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📝 Health check: http://localhost:${PORT}/health`);
      
      // Verify Twilio credentials after server starts (non-blocking)
      setTimeout(() => {
        try {
          const { verifyTwilioCredentials } = require('./integrations/twilio');
          verifyTwilioCredentials();
        } catch (error) {
          // Ignore errors - Twilio is optional
        }
      }, 1000);
    });
  })
  .catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
