import { Router, Request, Response } from 'express';
import { signupController, loginController, logoutController, getMeController } from '../auth/auth.controller';
import { authenticate } from '../auth/auth.middleware';
import { OAuth2Client } from 'google-auth-library';

const router = Router();

router.post('/signup', signupController);
router.post('/login', loginController);
router.post('/logout', logoutController);
router.get('/me', authenticate, getMeController);

// Google OAuth routes for Calendar integration
router.get('/google/authorize', (req: Request, res: Response) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8000/auth/google/callback';

  if (!clientId || !clientSecret) {
    return res.status(500).json({
      success: false,
      error: 'Google OAuth credentials not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file.',
    });
  }

  const oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);
  const scopes = ['https://www.googleapis.com/auth/calendar'];
  
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent', // Force consent to get refresh token
  });

  res.redirect(url);
});

router.get('/google/callback', async (req: Request, res: Response) => {
  const { code } = req.query;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8000/auth/google/callback';

  if (!code) {
    return res.status(400).send(`
      <html>
        <body>
          <h1>Error</h1>
          <p>No authorization code received.</p>
        </body>
      </html>
    `);
  }

  if (!clientId || !clientSecret) {
    return res.status(500).send(`
      <html>
        <body>
          <h1>Error</h1>
          <p>Google OAuth credentials not configured.</p>
        </body>
      </html>
    `);
  }

  try {
    const oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);
    const { tokens } = await oauth2Client.getToken(code as string);

    // Get calendar email
    oauth2Client.setCredentials(tokens);
    const { google } = await import('googleapis');
    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    const calendarList = await calendar.calendarList.list();
    const primaryCalendar = calendarList.data.items?.find(cal => cal.primary);
    const calendarEmail = primaryCalendar?.id || (tokens as any).email || 'your-email@gmail.com';

    // Display tokens in a user-friendly HTML page
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Google Calendar OAuth Success</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              max-width: 800px;
              margin: 50px auto;
              padding: 20px;
              background: #f5f5f5;
            }
            .container {
              background: white;
              padding: 30px;
              border-radius: 8px;
              box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            h1 {
              color: #34a853;
              margin-bottom: 20px;
            }
            .success {
              background: #e8f5e9;
              border-left: 4px solid #34a853;
              padding: 15px;
              margin: 20px 0;
            }
            .token-box {
              background: #f5f5f5;
              border: 1px solid #ddd;
              border-radius: 4px;
              padding: 15px;
              margin: 15px 0;
              word-break: break-all;
              font-family: monospace;
              font-size: 12px;
            }
            .copy-btn {
              background: #4285f4;
              color: white;
              border: none;
              padding: 8px 16px;
              border-radius: 4px;
              cursor: pointer;
              margin-top: 10px;
            }
            .copy-btn:hover {
              background: #357ae8;
            }
            .instructions {
              background: #fff3cd;
              border-left: 4px solid #ffc107;
              padding: 15px;
              margin: 20px 0;
            }
            code {
              background: #f5f5f5;
              padding: 2px 6px;
              border-radius: 3px;
              font-family: monospace;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>✅ Google Calendar OAuth Success!</h1>
            
            <div class="success">
              <strong>Success!</strong> Your Google Calendar has been authorized.
            </div>

            <h2>Add these to your <code>.env</code> file:</h2>
            
            <div>
              <strong>Calendar Email:</strong>
              <div class="token-box" id="calendarEmail">${calendarEmail}</div>
              <button class="copy-btn" onclick="copyToClipboard('calendarEmail')">Copy</button>
            </div>

            <div>
              <strong>Refresh Token:</strong>
              <div class="token-box" id="refreshToken">${tokens.refresh_token || 'No refresh token (you may need to revoke access and try again)'}</div>
              <button class="copy-btn" onclick="copyToClipboard('refreshToken')">Copy</button>
            </div>

            <div class="instructions">
              <h3>📝 Instructions:</h3>
              <ol>
                <li>Copy the <strong>Calendar Email</strong> above</li>
                <li>Copy the <strong>Refresh Token</strong> above</li>
                <li>Add them to your <code>.env</code> file:</li>
              </ol>
              <pre style="background: #f5f5f5; padding: 15px; border-radius: 4px; overflow-x: auto;">
GOOGLE_CALENDAR_EMAIL=${calendarEmail}
GOOGLE_REFRESH_TOKEN=${tokens.refresh_token || 'YOUR_REFRESH_TOKEN_HERE'}
              </pre>
              <p><strong>Note:</strong> If you don't see a refresh token, you may need to revoke access and try again, making sure to select "consent" when prompted.</p>
            </div>
          </div>

          <script>
            function copyToClipboard(elementId) {
              const element = document.getElementById(elementId);
              const text = element.textContent;
              navigator.clipboard.writeText(text).then(() => {
                alert('Copied to clipboard!');
              }).catch(err => {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = text;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                alert('Copied to clipboard!');
              });
            }
          </script>
        </body>
      </html>
    `;

    res.send(html);
  } catch (error: any) {
    console.error('OAuth callback error:', error);
    res.status(500).send(`
      <html>
        <body>
          <h1>Error</h1>
          <p>Failed to exchange authorization code: ${error.message}</p>
          <p>Please try again.</p>
        </body>
      </html>
    `);
  }
});

export default router;
