# ElderCare Connect

An Agentic AI Platform for Elderly Care Coordination with Tamil Voice-Call Medicine Reminders and a RAG-Based Health Records Assistant (Final-Year B.Tech IT Project).

## Key Features
- **Authentication & RBAC:** JWT login/register for `family`, `caregiver`, `doctor`, and `admin` roles.
- **Elder Profiles:** Medical conditions, allergies, emergency contacts, and caregiver/doctor assignment.
- **Medicine Scheduler & Rule-Based Reminders:** 24-hour `HH:mm` schedules with `node-cron` (`Asia/Kolkata`) creating `pending` logs and flagging `missed_dose` alerts after 30 minutes (no AI for alerts).
- **Caregiver Tasks & Vitals:** Task assignment/check-ins and time-series vitals (`bp`, `sugar`, `pulse`, `weight`, `temperature`).
- **Real-Time Alerts & SOS:** Socket.io live rooms (`elder:<elderId>`), SOS trigger with optional `nodemailer` email, and daily rule-based inactivity checks.
- **Doctor Appointments & Family Chat:** Double-booking prevention, doctor notes, live family chat, and caregiver/doctor shift notes.
- **AI Daily Summary (with Rule Fallback):** Gemini API summary in English (`en`) or Tamil (`ta`) with deterministic rule-based stats and fallback.
- **Admin Analytics:** MongoDB aggregations for adherence rates, alerts per week, tasks completion, and user management.

## Tech Stack
- **Backend:** Node.js (CommonJS), Express, MongoDB Atlas (Mongoose), JWT, `bcryptjs`, `socket.io`, `node-cron`, `nodemailer`, `@google/genai`
- **Frontend:** React (Vite), Tailwind CSS *(upcoming)*
- **Testing:** Jest, Supertest, `mongodb-memory-server`

---

## Setup Steps (`/server`)
1. Navigate to the server folder and install dependencies:
   ```powershell
   cd server
   npm install
   ```
2. Create `server/.env` from `.env.example`:
   ```powershell
   copy .env.example .env
   ```
3. Fill in `server/.env`:
   - `PORT=5000`
   - `MONGO_URI=<your_mongodb_atlas_uri>`
   - `JWT_SECRET=<any_long_random_secret>`
   - `ADMIN_EMAIL=<your_admin_email>`
   - `ADMIN_PASSWORD=<your_admin_password>`
   - `GEMINI_API_KEY=<optional_gemini_key>`
   - `GEMINI_MODEL=gemini-2.5-flash`
4. Start the development server:
   ```powershell
   npm run dev
   ```

---

## How to Seed Demo Data
*(Refuses to run if `NODE_ENV=production`)*
```powershell
cd server
npm run seed
```

### Demo Logins (Password for all: `Demo@1234`)
| Role | Email |
| :--- | :--- |
| `admin` | `admin@eldercare.demo` |
| `family` | `family1@eldercare.demo` |
| `family` | `family2@eldercare.demo` |
| `caregiver` | `caregiver1@eldercare.demo` |
| `caregiver` | `caregiver2@eldercare.demo` |
| `doctor` | `doctor@eldercare.demo` |

---

## How to Run Tests
Tests use `mongodb-memory-server` and never touch your real Atlas database:
```powershell
cd server
npm test
```

## API Documentation
- Full endpoint & Socket.io reference: [server/API.md](server/API.md)
- Postman Collection: [docs/ElderCare.postman_collection.json](docs/ElderCare.postman_collection.json)

---

## Voice-Call Medicine Reminders (Twilio + ngrok)
1. **Install ngrok** and expose port `5000`:
   ```powershell
   ngrok http 5000
   ```
   Copy the `https://....ngrok-free.app` URL into `PUBLIC_BASE_URL` in `server/.env`.
2. **Verify phone numbers on a Twilio Trial account:**
   - In Twilio Console -> **Phone Numbers -> Manage -> Verified Caller IDs**, add and verify the elder's E.164 phone number (e.g. `+919876543210`).
3. **Set `.env` values:**
   - `VOICE_CALLS_ENABLED=true`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `PUBLIC_BASE_URL`.
4. **Tamil audio fallback:**
   - If `TWILIO_TTS_VOICE` is left empty for `ta-IN`, Twilio plays static `.mp3` files from `server/public/voice/` (see [server/public/voice/README.md](server/public/voice/README.md)).
5. **Rule-based speech confirmation (optional):**
   - Set `VOICE_SPEECH_ENABLED=true` and `VOICE_SPEECH_MIN_CONFIDENCE=0.6` in `server/.env` to accept spoken `"yes"`/`"ஆம்"` or `"no"`/`"இன்னும் இல்லை"` alongside keypad `1`/`2`. Only outcome, `method` (`keypad`|`speech`), and `confidence` are stored (never audio or transcripts).

---

## RAG Health Records Assistant (Atlas Vector Search)
For local development, keep `RAG_SEARCH_MODE=local` in `server/.env`.
To use **MongoDB Atlas Vector Search** (`RAG_SEARCH_MODE=atlas`), create a Search Index named **`vector_index`** on the **`documentchunks`** collection with `numDimensions` matching `EMBEDDING_DIMENSIONS` (default `768`):
```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "elder"
    }
  ]
}
```

---

## Care Agent (Gemini Function Calling & Human Approval)
When `AGENT_ENABLED=true` in `server/.env`, the Care Agent automatically investigates high-severity `missed_dose` alerts, `inactivity` alerts, and `voice_unconfirmed` alerts (or manual triggers via `POST /api/elders/:id/agent/run`).

### Whitelisted Tools
| Tool | Category | Approval Needed? |
| :--- | :--- | :--- |
| `getRecentLogs`, `getRecentVitals`, `getOpenAlerts`, `getTaskStatus`, `searchRecords` | Read-only | No |
| `notifyFamily` (`agent_notice`), `requestCaregiverCheck` (1 task), `saveReport` | Low-risk action | No |
| `proposeAppointment` | Doctor booking | **Yes** (Family/Admin must approve via `PUT /api/approvals/:id/approve`) |

### Safety Limits
- `elderId` is injected by the server context (never a model parameter).
- Cooldown (`AGENT_COOLDOWN_MINUTES=30`), max steps (`AGENT_MAX_STEPS=6`), 30s model timeout, and approval expiry (`AGENT_APPROVAL_HOURS=24`).
- Every model message, tool call, result, and blocked call is recorded in `AgentStep`.

---

## Adherence Report PDF
- Downloadable A4 PDF (`GET /api/elders/:elderId/reports/adherence.pdf?days=7|30|90&language=en|ta`) and on-screen JSON preview (`GET /api/elders/:elderId/reports/adherence`).
- To embed **Hind Madurai** (English + Tamil) in PDFs, place `HindMadurai-Regular.ttf` and `HindMadurai-Bold.ttf` in `server/assets/fonts/` (see [server/assets/fonts/LICENSE.txt](server/assets/fonts/LICENSE.txt)).
