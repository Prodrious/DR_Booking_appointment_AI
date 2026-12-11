# CarePulse Medical Center — MedBot AI & Doctor Booking Portal

A full-stack healthcare consultation and doctor appointment booking portal featuring an embeddable, floating **MedBot AI** assistant powered by **Google Gemini** and **local Ollama** LLMs, with Role-Based Access Control (RBAC), consent-gated PDF lab report analysis, and multi-layer AI safety guardrails.

---

## Key Features

- **Dual AI Engine Switch (Gemini & Ollama):** Toggle seamlessly between Google Gemini (cloud) and local Ollama (`llama3.2` or auto-detected installed models) directly in the chatbot header with streaming typewriter animations and smart offline fallback.
- **Role-Based Access Control (RBAC):** JWT + Bcrypt authentication across `guest`, `patient`, `provider`, and `admin` roles with strict cross-patient session and appointment isolation.
- **Doctor Appointment Booking & Schedules:**
  - Step-by-step inline chat booking flow and scheduling modal for patients.
  - Chronological daily patient schedule lookup for authenticated doctors/providers.
- **Consent-Gated Lab Report Parsing:** Client-side extraction of health metrics (HbA1c, glucose, lipids, CBC, vitamins, thyroid, kidney markers) from `.pdf`, `.txt`, `.csv`, `.json`, `.doc`, `.docx`, `.log`, and `.md` files using `pdfjs-dist`, locked behind patient authentication and an explicit consent modal.
- **Multi-Layer AI Guardrails (`guardrailsService.js`):**
  1. **Input Validation:** Control-character sanitization, length cap (`2,000` chars), spam/unbroken-token rejection, and file type/size (`10 MB`) checks.
  2. **Prompt Injection Detection:** Blocks instruction-override, jailbreak, role-spoofing delimiters, and secret-extraction attempts across chat inputs and uploaded documents.
  3. **Sensitive Data Detection & Redaction:** Blocks secrets/API keys/passwords/payment cards/SSN/PAN/Aadhaar inputs and redacts emails, phone numbers, and internal IDs from prompts and AI outputs.
  4. **Medical Scope Filtering:** Rejects non-medical queries (coding, finance, sports, politics, general trivia, creative writing) before reaching the LLM.
- **PostgreSQL + In-Memory Fallback:** Uses PostgreSQL (`pg`) when available and automatically falls back to an in-memory store (`server/db.js`) so the app runs cleanly out of the box.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, CSS3, PDF.js (`pdfjs-dist`)
- **AI Providers:** Google Gemini API, Local Ollama API (`/ollama-api`)
- **Backend:** Node.js, Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **Database:** PostgreSQL (`pg`) with automatic in-memory fallback

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the project root (keep real keys private and out of Git):
```env
PORT=5000
NODE_ENV=development

JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=1h

# PostgreSQL (optional — backend falls back to in-memory storage if unavailable)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/medbot_db

# AI Configuration
VITE_GEMINI_API_KEY=your_gemini_api_key_here
VITE_AI_PROVIDER=gemini
VITE_OLLAMA_MODEL=llama3.2
OLLAMA_HOST=http://localhost:11434
```

*(Optional)* Initialize PostgreSQL tables using `server/schema.sql`.

### 3. (Optional) Start Local Ollama
If you plan to switch to **Ollama** in the chatbot header:
```bash
ollama run llama3.2
```

### 4. Run Backend and Frontend
Start the Express API server (`http://localhost:5000`):
```bash
npm run server
```

In a second terminal, start the Vite dev server (`http://localhost:3000`):
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Available Scripts

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `vite` | Starts the Vite frontend dev server on port `3000` |
| `npm run server` | `node server/server.js` | Starts the Express backend API on port `5000` |
| `npm run start` | `node server/server.js` | Alias to start the Express backend |
| `npm run build` | `vite build` | Builds production assets into `dist/` |
| `npm run preview` | `vite preview` | Previews the production `dist/` build locally |

---

## API Endpoints

- `POST /api/auth/login` — Authenticate user and issue JWT
- `POST /api/auth/register` — Register a `patient` or `provider` account
- `GET /api/auth/me` — Fetch authenticated session profile
- `POST /api/patient/consent` — Record mandatory patient consent before report analysis
- `POST /api/documents/upload-check` — Verify `patient`-only upload permissions
- `GET /api/admin/audit` — Retrieve audit logs (`admin` only)
- `POST /api/appointments` — Book a doctor appointment
- `GET /api/appointments/today` — Fetch today's chronological schedule for a provider
- `GET /api/appointments/my` — Fetch authenticated patient's booked appointments
- `GET /api/doctors` — List available portal physicians
- `GET /api/status` — Check backend and PostgreSQL connectivity status

---

## Embedding `ChatWidget`

```jsx
import { ChatWidget } from './components/ChatWidget';

<ChatWidget
  inline={false}
  title="MedBot Health Assistant"
  subtitle="CarePulse Medical Center"
  currentUser={currentUser}
  onAppointmentIntent={(data) => console.log(data)}
  onRequireAuth={(user) => console.log(user)}
/>
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `inline` | `boolean` | `false` | `true` docks inline; `false` renders floating launcher |
| `geminiApiKey` | `string` | `''` | Optional Gemini API key override |
| `model` | `string` | `'gemini-3.5-flash-lite'` | Default Gemini model |
| `title` | `string` | `'MedBot Health Assistant'` | Chat header title |
| `subtitle` | `string` | `'CarePulse Medical Center'` | Default subtitle |
| `currentUser` | `object` | `null` | Active authenticated user object |
| `onAppointmentIntent` | `(data) => void` | `null` | Callback fired on booking intents/confirmations |
| `onRequireAuth` | `(user) => void` | `null` | Callback fired after sign-in inside the widget |

---

## Project Structure

```text
DR_BOOKING/
├── server/
│   ├── authMiddleware.js      # JWT verification & role enforcement middleware
│   ├── db.js                  # PostgreSQL pool + in-memory fallback store
│   ├── schema.sql             # Database schema definition
│   └── server.js              # Express REST API gateway
├── src/
│   ├── components/
│   │   ├── AppointmentModal.jsx / .css
│   │   ├── AuthModal.jsx / .css
│   │   ├── ChatInput.jsx
│   │   ├── ChatWidget.jsx / .css
│   │   ├── ConsentModal.jsx
│   │   ├── MessageList.jsx
│   │   └── QuickActions.jsx
│   ├── services/
│   │   ├── appointmentService.js
│   │   ├── authService.js
│   │   ├── fileMetricsService.js
│   │   ├── geminiService.js
│   │   ├── guardrailsService.js
│   │   └── ollamaService.js
│   ├── App.jsx / App.css
│   ├── index.js
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```
