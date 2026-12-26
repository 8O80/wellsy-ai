# CareMate Frontend

A Next.js frontend application for CareMate, an AI-powered healthcare assistant for booking appointments and managing health information.

## Features

- 🔐 **Authentication** - Sign up and sign in with email/password
- 💬 **AI Chat Interface** - Natural conversation with streaming responses
- 🎤 **Voice Mode** - Speech-to-text input and text-to-speech output
- 🏥 **Clinic Selection** - Browse and select nearby clinics
- 📅 **Slot Picker** - View and book available appointment slots
- 📋 **Appointments** - View booking history and confirmations
- 👤 **Profile Management** - Manage health profile, allergies, medications
- 🧠 **Memory Summary** - AI-generated summary of health information

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui (Radix UI)
- **State Management**: React Hooks
- **API Communication**: Fetch API with SSE streaming
- **Backend LLM**: OpenRouter (via backend API)
- **TTS**: ElevenLabs (via backend API)

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
Create a `.env.local` file:
```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
├── app/                    # Next.js app router pages
│   ├── auth/              # Authentication pages
│   ├── chat/              # Chat interface
│   ├── appointments/      # Appointments page
│   └── profile/           # Profile page
├── components/            # React components
│   ├── auth/             # Authentication components
│   ├── chat/             # Chat UI components
│   ├── booking/          # Booking/clinic components
│   ├── profile/          # Profile components
│   └── ui/               # shadcn/ui components
├── lib/                  # Utilities and API client
├── types/                # TypeScript type definitions
└── hooks/                # Custom React hooks
```

## Key Features Implementation

### Chat Streaming
- Uses Server-Sent Events (SSE) for real-time streaming
- Displays partial text as it streams
- Handles final message and UI hints

### Voice Mode
- **Input**: Web Speech API for speech-to-text
- **Output**: ElevenLabs TTS audio playback
- Toggle voice replies on/off

### UI Hints System
Backend-driven UI rendering:
- `CLINIC_LIST` - Shows clinic selection cards
- `SLOT_PICKER` - Shows available time slots
- `CONFIRM_APPOINTMENT` - Shows confirmation modal
- `ACTION_CHIPS` - Shows quick action buttons
- `SAFETY_URGENT` - Shows emergency banner

### Protected Routes
Middleware protects:
- `/chat`
- `/appointments`
- `/profile`

Redirects unauthenticated users to `/auth/login`.

## API Integration

The frontend expects a backend API at `NEXT_PUBLIC_API_URL` with the following endpoints:

### Authentication

- `POST /auth/login`
  - Request: `{ email: string, password: string }`
  - Response: `{ token: string, user: any }`
  
- `POST /auth/signup`
  - Request: `{ email: string, password: string, name: string }`
  - Response: `{ token: string, user: any }`

### Chat

- `POST /chat/send` - Send chat message
- `POST /chat/stream` - Stream chat response (SSE)

### Appointments

- `GET /appointments` - Get user appointments
- `POST /appointments/confirm` - Confirm appointment

### Profile

- `GET /profile` - Get user profile
- `PUT /profile` - Update user profile
- `GET /profile/memory` - Get memory summary

## Development

### Build for Production
```bash
npm run build
npm start
```

### Linting
```bash
npm run lint
```

## Architecture

The frontend communicates with a backend API that handles:
- **LLM Processing**: OpenRouter for AI responses
- **Agent Logic**: Backend processes user requests and manages conversation state
- **TTS**: ElevenLabs for text-to-speech audio generation
- **Business Logic**: Triage, clinic availability, appointment booking

Flow: `User → Frontend → Backend (OpenRouter → Agent Logic → ElevenLabs) → Frontend → User`

## Notes

- Authentication tokens are stored in localStorage (in production, use httpOnly cookies)
- Voice recognition requires HTTPS or localhost
- The app is designed to work with a backend API that provides state and UI hints
- All business logic (triage, availability) is handled by the backend
- The frontend is LLM-agnostic and works with any backend that implements the API contract

## License

MIT
