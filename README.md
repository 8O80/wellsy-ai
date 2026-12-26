# Wellsy AI

**An AI-powered health companion for conversational symptom assessment, triage, clinic discovery, and appointment booking.**

Wellsy AI combines a stateful multi-tool LLM agent with voice, phone, maps, and calendar integrations to guide patients from initial symptom intake through safe triage and real-time clinic appointment scheduling.

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Wellsy AI Home Screen" width="280" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/chats.png" alt="Wellsy AI Chats Screen" width="280" />
</p>

---

## Key Features

- **Stateful AI Triage Agent**: Guides conversations through structured stages (`ONBOARDING` → `INTAKE` → `TRIAGE` → `RECOMMEND_APPOINTMENT` → `GET_LOCATION` → `SHOW_CLINICS` → `GET_AVAILABILITY` → `CONFIRM_SLOT` → `CONFIRMED`) with deterministic red-flag escalation (`SAFETY_URGENT`).
- **Real-Time Streaming & Driven UI**: Server-Sent Events (SSE) chat streaming paired with backend-driven UI hints (`CLINIC_LIST`, `SLOT_PICKER`, `CONFIRM_APPOINTMENT`, `ACTION_CHIPS`, `SAFETY_URGENT`) and an interactive pain scale.
- **Clinic Discovery & Scheduling**: Resolves user location via Google Maps / Places API, ranks nearby clinics, checks availability via Google Calendar / shared schedules, and confirms appointments end-to-end.
- **Multimodal Voice & Phone Support**:
  - Browser speech-to-text (Web Speech API) and natural text-to-speech playback via **ElevenLabs**.
  - Inbound AI phone assistant and automated SMS confirmations/notifications via **Twilio**.
- **Persistent Health Profile & Memory**: Stores allergies, medications, conditions, and AI-extracted patient context across sessions, protected with JWT + bcrypt authentication.

---

## Architecture

```mermaid
flowchart LR
    U[User / Patient] --> FE[Next.js 14 Frontend<br/>TypeScript · Tailwind · shadcn/ui]
    U -->|Phone / SMS| TW[Twilio Voice & SMS]
    FE -->|REST + SSE| BE[Express & TypeScript Backend<br/>Agent · State Machine · Auth]
    TW -->|Webhooks| BE
    BE --> DB[(MongoDB / Mongoose)]
    BE --> LLM[OpenRouter LLM]
    BE --> MAPS[Google Maps & Places]
    BE --> CAL[Google Calendar OAuth2]
    BE --> TTS[ElevenLabs TTS]
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Radix UI / shadcn/ui |
| **Backend** | Node.js, Express, TypeScript, Zod, JWT, bcrypt |
| **Database** | MongoDB, Mongoose |
| **AI & Agent** | OpenRouter API (tool-calling agent + state machine) |
| **Integrations** | Google Maps / Places API, Google Calendar API, ElevenLabs TTS, Twilio Voice & SMS |

---

## Project Structure

```text
wellsy-ai/
├── backend/
│   ├── src/
│   │   ├── agent/          # Prompting, state machine, agent runner, and tools
│   │   ├── auth/           # JWT authentication controller, service, and middleware
│   │   ├── config/         # Database connection setup
│   │   ├── db/             # Mongoose models (User, Profile, Conversation, Message, Clinic, Appointment)
│   │   ├── integrations/   # OpenRouter, Google Maps, Google Calendar, ElevenLabs, Twilio
│   │   ├── routes/         # Express route handlers (auth, chat, profile, clinics, appointments, voice, phone)
│   │   └── utils/          # Safety guardrails and error handling
│   ├── data/               # Shared schedule template
│   └── .env.example        # Backend environment variable template
├── frontend/
│   ├── app/                # Next.js App Router pages (home, auth, chat, appointments, profile)
│   ├── components/         # Auth, booking, chat, dashboard, profile, and UI components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # API client and utilities
│   ├── types/              # Shared TypeScript definitions
│   └── .env.example        # Frontend environment variable template
└── docs/
    └── screenshots/        # Application UI screenshots
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**
- **MongoDB** (local instance or MongoDB Atlas)
- API keys for **OpenRouter** (required for AI chat), plus optional keys for **Google Maps**, **Google Calendar**, **ElevenLabs**, and **Twilio**

### 1. Clone the Repository

```bash
git clone https://github.com/8O80/wellsy-ai.git
cd wellsy-ai
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and configure your environment variables (at minimum `MONGODB_URI`, `JWT_SECRET`, and `OPENROUTER_API_KEY`).

Start the backend development server:

```bash
npm run dev
```

The API will run at `http://localhost:8000`.

### 3. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
```

Ensure `NEXT_PUBLIC_API_URL=http://localhost:8000` is set in `frontend/.env.local`, then start the Next.js server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Core API Endpoints

| Domain | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/google` |
| **Chat** | `POST /chat/send`, `POST /chat/stream` (SSE), `GET /chat/conversations` |
| **Profile** | `GET /profile`, `PUT /profile`, `GET /profile/memory` |
| **Clinics & Booking** | `GET /clinics`, `GET /appointments`, `POST /appointments/confirm` |
| **Voice & Phone** | `POST /voice/tts`, `POST /phone/incoming`, `GET /phone/number` |

---

## Medical Disclaimer

Wellsy AI is a software engineering project for demonstration and informational purposes only. It is **not** a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of a qualified healthcare provider, and call emergency services immediately in the event of a medical emergency.

---

## License

This project is licensed under the MIT License.
