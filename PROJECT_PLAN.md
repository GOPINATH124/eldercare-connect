# ElderCare Connect — Project Plan

**ElderCare Connect** is an Agentic AI Platform for Elderly Care Coordination with Tamil Voice-Call Medicine Reminders and a RAG-Based Health Records Assistant (Final-Year B.Tech IT Project).

## Tech Stack
- **Frontend (`/client`):** React (Vite), Tailwind CSS, React Router, Axios, Socket.io-client, Recharts (for vitals charts)
- **Backend (`/server`):** Node.js (CommonJS), Express.js, MongoDB Atlas (Mongoose), JWT + bcrypt, Socket.io, `node-cron`
- **AI & Services:** Google Gemini API (Daily Summary & Care Agent function calling)
- **Phase 2 (Later):** Twilio (Tamil Voice Calls), OpenAI Whisper (Voice-to-Text confirmation), MongoDB Vector Search (RAG Health Records Assistant), PDFKit / jsPDF (Adherence Report PDF)

## Guardrails & Design Principles
- **Safety & Scope:** AI only generates reminders, summaries, and record retrieval—**never** medical diagnosis or medical advice.
- **Deterministic Alerts:** Missed-dose alerts and vitals threshold alerts are strictly **rule-based** (`node-cron` + explicit rules), not AI-based.
- **Security:** All secrets live in `.env` (never hardcoded). Passwords hashed with `bcrypt`; routes protected with JWT and role-based access control (RBAC).
- **Code Style:** CommonJS (`require`/`module.exports`) in `/server`, beginner-friendly structure, and short comments for viva explanation.

---

## 1. Final Folder Structure

```text
eldercare-connect/
├── client/                             # React frontend (Vite)
│   ├── public/
│   ├── src/
│   │   ├── api/                        # Axios instance & per-module API helpers
│   │   ├── components/                 # Reusable UI (Navbar, Sidebar, AlertBanner, Charts)
│   │   ├── context/                    # AuthContext, SocketContext
│   │   ├── pages/
│   │   │   ├── auth/                   # Login, Register
│   │   │   ├── dashboard/              # Family, Caregiver, Doctor, Admin dashboards
│   │   │   ├── elders/                 # Elder profile, medicines, tasks, vitals
│   │   │   ├── appointments/           # Doctor appointment booking
│   │   │   ├── chat/                   # Family chat & caregiver notes
│   │   │   ├── records/                # Health documents & RAG assistant (Phase 2)
│   │   │   └── admin/                  # Admin analytics & user management
│   │   ├── routes/                     # ProtectedRoute, RoleRoute
│   │   ├── utils/                      # Date formatters, role helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/                             # Node.js + Express backend (CommonJS)
│   ├── config/
│   │   ├── db.js                       # MongoDB Atlas connection
│   │   └── env.js                      # Environment variable validation
│   ├── controllers/                    # Business logic per module
│   │   ├── authController.js
│   │   ├── elderController.js
│   │   ├── medicineController.js
│   │   ├── taskController.js
│   │   ├── vitalController.js
│   │   ├── appointmentController.js
│   │   ├── messageController.js
│   │   ├── documentController.js
│   │   ├── alertController.js
│   │   ├── summaryController.js
│   │   ├── agentController.js
│   │   └── adminController.js
│   ├── jobs/
│   │   ├── medicineCron.js             # Rule-based medicine reminder & missed-dose job
│   │   └── summaryCron.js              # Daily Gemini summary job
│   ├── middleware/
│   │   ├── authMiddleware.js           # Verify JWT token
│   │   ├── roleMiddleware.js           # Check allowed roles
│   │   └── errorMiddleware.js          # Global error handler
│   ├── models/                         # Mongoose schemas (11 collections)
│   │   ├── User.js
│   │   ├── Elder.js
│   │   ├── Medicine.js
│   │   ├── MedicineLog.js
│   │   ├── Task.js
│   │   ├── Vital.js
│   │   ├── Appointment.js
│   │   ├── Message.js
│   │   ├── Document.js
│   │   ├── Alert.js
│   │   └── AgentLog.js
│   ├── routes/                         # Express route definitions
│   │   ├── authRoutes.js
│   │   ├── elderRoutes.js
│   │   ├── medicineRoutes.js
│   │   ├── taskRoutes.js
│   │   ├── vitalRoutes.js
│   │   ├── appointmentRoutes.js
│   │   ├── messageRoutes.js
│   │   ├── documentRoutes.js
│   │   ├── alertRoutes.js
│   │   ├── summaryRoutes.js
│   │   ├── agentRoutes.js
│   │   └── adminRoutes.js
│   ├── services/                       # External integrations & helpers
│   │   ├── geminiService.js            # Gemini daily summary & function calling
│   │   ├── twilioService.js            # Phase 2: Tamil voice calls
│   │   ├── whisperService.js           # Phase 2: Speech-to-text
│   │   ├── ragService.js               # Phase 2: Vector search & RAG
│   │   └── pdfService.js               # Phase 2: Adherence report PDF
│   ├── sockets/
│   │   └── socketHandler.js            # Socket.io rooms for SOS & live chat
│   ├── .env.example
│   ├── package.json
│   └── server.js                       # Express + HTTP + Socket.io entry point
│
├── PROJECT_PLAN.md
└── README.md
```

---

## 2. MongoDB Collections (Mongoose Schemas)

| # | Collection (`Model`) | Key Fields | Purpose |
| :--- | :--- | :--- | :--- |
| 1 | `users` (`User`) | `name`, `email`, `passwordHash`, `role` (`family` \| `caregiver` \| `doctor` \| `admin`), `phone`, `preferredLanguage` (`en` \| `ta`), `isActive`, `createdAt` | Stores all users, credentials, and RBAC roles. |
| 2 | `elders` (`Elder`) | `name`, `age`, `gender`, `bloodGroup`, `phone`, `preferredLanguage` (`ta` \| `en`), `medicalConditions` (`[String]`), `allergies` (`[String]`), `emergencyContacts` (`[{ name, phone, relation }]`), `familyIds` (`[ObjectId]`), `caregiverIds` (`[ObjectId]`), `doctorId` (`ObjectId`), `createdAt` | Core elder profile linked to family, caregivers, and doctor. |
| 3 | `medicines` (`Medicine`) | `elderId` (`ObjectId`), `name`, `dosage`, `frequency`, `scheduleTimes` (`[String]` e.g. `["08:00", "20:00"]`), `startDate`, `endDate`, `instructions`, `voiceReminderEnabled` (`Boolean`), `isActive`, `prescribedBy` (`ObjectId`) | Medicine & routine schedules monitored by `node-cron`. |
| 4 | `medicinelogs` (`MedicineLog`) | `medicineId` (`ObjectId`), `elderId` (`ObjectId`), `scheduledTime` (`Date`), `status` (`pending` \| `taken` \| `missed`), `takenAt` (`Date`), `confirmedVia` (`app` \| `voice_call`), `loggedBy` (`ObjectId`) | Rule-based adherence tracking for every scheduled dose. |
| 5 | `tasks` (`Task`) | `elderId` (`ObjectId`), `assignedTo` (`ObjectId`), `createdBy` (`ObjectId`), `title`, `description`, `dueTime`, `priority` (`low` \| `medium` \| `high`), `status` (`pending` \| `in_progress` \| `completed`), `checkInTime`, `notes`, `completedAt` | Caregiver task assignment and check-in logs. |
| 6 | `vitals` (`Vital`) | `elderId` (`ObjectId`), `recordedBy` (`ObjectId`), `systolicBP`, `diastolicBP`, `heartRate`, `bloodSugar`, `temperature`, `oxygenLevel`, `notes`, `recordedAt` | Time-series health vitals for charts and rule-based alerts. |
| 7 | `appointments` (`Appointment`) | `elderId` (`ObjectId`), `doctorId` (`ObjectId`), `bookedBy` (`ObjectId`), `appointmentDate`, `reason`, `status` (`scheduled` \| `completed` \| `cancelled`), `doctorNotes`, `createdAt` | Doctor appointment booking and consultation notes. |
| 8 | `messages` (`Message`) | `elderId` (`ObjectId`), `senderId` (`ObjectId`), `senderRole`, `type` (`chat` \| `caregiver_note`), `content`, `createdAt` | Family group chat and caregiver shift notes per elder. |
| 9 | `documents` (`Document`) | `elderId` (`ObjectId`), `uploadedBy` (`ObjectId`), `title`, `category` (`prescription` \| `lab_report` \| `discharge_summary` \| `other`), `fileUrl`, `extractedText`, `embedding` (`[Number]`), `uploadedAt` | Health records & vector embeddings for RAG assistant. |
| 10 | `alerts` (`Alert`) | `elderId` (`ObjectId`), `triggeredBy` (`ObjectId`), `type` (`sos` \| `missed_dose` \| `abnormal_vital`), `severity` (`high` \| `critical`), `message`, `status` (`active` \| `acknowledged` \| `resolved`), `acknowledgedBy` (`ObjectId`), `resolvedAt`, `createdAt` | SOS emergency alerts and rule-based missed-dose/vital alerts. |
| 11 | `agentlogs` (`AgentLog`) | `elderId` (`ObjectId`), `triggeredBy` (`ObjectId`), `intent`, `toolCalled`, `toolInput` (`Object`), `toolOutput` (`Object`), `status` (`success` \| `failed`), `createdAt` | Audit log for every Gemini Care Agent function call. |

---

## 3. REST API List per Module

### Module 1: Login & Role-Based Access (`/api/auth`)
- `POST /api/auth/register` — Register a user with role (`family`, `caregiver`, `doctor`, `admin`)
- `POST /api/auth/login` — Authenticate user and return JWT + user info
- `GET /api/auth/me` — Get currently logged-in user (Authenticated)

### Module 2: Elder Profile & Health Record (`/api/elders`)
- `POST /api/elders` — Create elder profile (`family`, `admin`)
- `GET /api/elders` — List elders accessible to the logged-in user (All roles, scoped)
- `GET /api/elders/:id` — Get full elder profile (Assigned roles)
- `PUT /api/elders/:id` — Update elder details & emergency contacts (`family`, `admin`)
- `PATCH /api/elders/:id/assign` — Assign caregiver or doctor to elder (`family`, `admin`)

### Module 3: Medicine & Routine Scheduler (`/api/medicines`)
- `POST /api/medicines` — Create medicine schedule (`doctor`, `family`)
- `GET /api/medicines/elder/:elderId` — List active medicines for an elder (Assigned roles)
- `PUT /api/medicines/:id` — Update schedule/dosage (`doctor`, `family`)
- `DELETE /api/medicines/:id` — Deactivate medicine (`doctor`, `family`)
- `GET /api/medicines/logs/:elderId` — Get dose adherence logs (Assigned roles)
- `PATCH /api/medicines/logs/:logId` — Mark dose as `taken` or `missed` (`caregiver`, `family`)

### Module 4: Caregiver Task Assignment & Check-In (`/api/tasks`)
- `POST /api/tasks` — Assign task to caregiver (`family`, `doctor`, `admin`)
- `GET /api/tasks/elder/:elderId` — List tasks for an elder (Assigned roles)
- `PATCH /api/tasks/:id/status` — Update task status / caregiver check-in (`caregiver`, `family`)
- `DELETE /api/tasks/:id` — Remove a task (`family`, `admin`)

### Module 5: Health Vitals Log (`/api/vitals`)
- `POST /api/vitals` — Log vitals & trigger rule-based abnormal vital alert if needed (`caregiver`, `family`, `doctor`)
- `GET /api/vitals/elder/:elderId` — Get vitals history for charts (Assigned roles)

### Module 6: SOS Emergency Alert (`/api/alerts`)
- `POST /api/alerts/sos` — Trigger SOS alert & broadcast via Socket.io (Assigned roles)
- `GET /api/alerts/elder/:elderId` — List SOS, missed-dose, and vital alerts (Assigned roles)
- `PATCH /api/alerts/:id/acknowledge` — Acknowledge active alert (`family`, `caregiver`, `doctor`)
- `PATCH /api/alerts/:id/resolve` — Resolve alert (`family`, `caregiver`, `doctor`)

### Module 7: Doctor Appointment Booking (`/api/appointments`)
- `POST /api/appointments` — Book doctor appointment (`family`, `caregiver`)
- `GET /api/appointments/elder/:elderId` — View elder's appointments (Assigned roles)
- `PATCH /api/appointments/:id` — Update status or add doctor notes (`doctor`, `family`)

### Module 8: Family Chat & Caregiver Notes (`/api/messages`)
- `POST /api/messages` — Post chat message or caregiver note (Assigned roles)
- `GET /api/messages/elder/:elderId` — Fetch chat & notes history (Assigned roles)

### Module 9: AI Daily Summary (`/api/summaries`)
- `POST /api/summaries/generate/:elderId` — Generate Gemini daily summary from vitals, logs & tasks (`family`, `doctor`, `admin`)
- `GET /api/summaries/elder/:elderId` — Retrieve past daily summaries (Assigned roles)

### Module 10: Voice-Call Reminders — Phase 2 (`/api/voice`)
- `POST /api/voice/trigger/:logId` — Initiate Twilio Tamil voice reminder call (`system`/`admin`)
- `POST /api/voice/webhook` — Twilio callback + Whisper transcript to mark dose taken/missed (Twilio webhook)

### Module 11: AI Records Assistant (RAG) — Phase 2 (`/api/documents`)
- `POST /api/documents/upload/:elderId` — Upload record, extract text, store embeddings (`family`, `doctor`)
- `GET /api/documents/elder/:elderId` — List uploaded health documents (Assigned roles)
- `POST /api/documents/ask/:elderId` — Query records via MongoDB Vector Search + Gemini (Assigned roles)

### Module 12: Care Agent (Function Calling & Audit Log) — Phase 2 (`/api/agent`)
- `POST /api/agent/command` — Run natural-language coordination request via Gemini tool calling (`family`, `caregiver`, `doctor`)
- `GET /api/agent/logs/:elderId` — View Care Agent audit trail (`family`, `admin`)

### Module 13: Adherence Report PDF — Phase 2 (`/api/reports`)
- `GET /api/reports/adherence/:elderId` — Download medicine & vitals PDF report (Assigned roles)

### Module 14: Admin Analytics Dashboard (`/api/admin`)
- `GET /api/admin/stats` — Platform-wide counts (users, elders, active alerts, adherence rate) (`admin`)
- `GET /api/admin/users` — List & filter all users (`admin`)
- `PATCH /api/admin/users/:id/status` — Enable/disable a user (`admin`)

---

## 4. 10-Day Build Plan (First Review Scope)

**First Review Goal:** Working end-to-end demo of **Login, Role-Based Access, Elder Profile, and Medicine Scheduler with Rule-Based `node-cron` Reminders**.

| Day | Milestone | Deliverables |
| :--- | :--- | :--- |
| **Day 1** | **Repo & Backend Setup** | Initialize `/server` (CommonJS Express app, `db.js` for MongoDB Atlas, `.env` template, error middleware) and `/client` (Vite + React + Tailwind). |
| **Day 2** | **User Model & Auth APIs** | Create `User.js`, `authController.js` (`register`, `login`, `me`) with `bcrypt` + JWT, and `authMiddleware.js` + `roleMiddleware.js`. |
| **Day 3** | **Frontend Auth & RBAC** | Build `AuthContext`, Login & Register pages, `ProtectedRoute`, `RoleRoute`, and base Dashboard shell per role. |
| **Day 4** | **Elder Profile Backend** | Create `Elder.js`, `elderController.js`, and `elderRoutes.js` (create, list scoped by role, view, update, assign caregiver/doctor). |
| **Day 5** | **Elder Profile Frontend** | Build Elder Profile list, create/edit form (conditions, allergies, emergency contacts), and caregiver/doctor assignment UI. |
| **Day 6** | **Medicine Scheduler Backend** | Create `Medicine.js`, `MedicineLog.js`, `medicineController.js`, and `medicineRoutes.js` (CRUD + adherence log updates). |
| **Day 7** | **Rule-Based `node-cron` Jobs** | Build `medicineCron.js` to create `pending` dose logs at scheduled times and flag `missed` doses after grace period (rule-based, creates `Alert` record). |
| **Day 8** | **Medicine Scheduler Frontend** | Build Medicine Schedule form, today's dose checklist ("Mark Taken" / "Missed"), and adherence history table. |
| **Day 9** | **Role Dashboards & Integration** | Wire up Family, Caregiver, Doctor, and Admin landing views showing assigned elders, upcoming medicines, and missed-dose alerts. |
| **Day 10** | **First Review Testing & Polish** | Test all 4 roles end-to-end, verify `.env.example` & `README.md`, add clear viva comments, and run a full dry-run of the First Review demo. |

---

## 5. Risks & What to Build Later

### Key Risks & Mitigations
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Timezone mismatch in `node-cron`** | Medicine reminders fire at the wrong hour on local vs. cloud servers. | Store schedule times clearly and configure `node-cron` with explicit timezone (`Asia/Kolkata`). |
| **AI hallucination / medical liability** | Gemini giving medical advice or wrong dosage info. | Strict system prompt: summaries & coordination only; never diagnosis or prescription advice. Keep missed-dose detection 100% rule-based. |
| **Scope creep before First Review** | Incomplete core modules if Twilio/RAG are started too early. | Freeze First Review scope to Modules 1–3 (+ Admin/Role views); defer Modules 4–14 to Phase 2/3. |
| **Twilio trial & Tamil ASR accuracy** | Trial accounts only call verified numbers; Tamil speech recognition varies. | Verify test phone numbers early; support keypad DTMF fallback (`Press 1 if taken`) alongside Whisper. |
| **Leaked API keys in GitHub** | Exposed MongoDB/Gemini/Twilio credentials. | Keep `.env` in `.gitignore` and only commit `.env.example`. |

### What to Build Later (Post-First Review)
- **Phase 2 (Core Care & Real-Time):**
  - Module 4: Caregiver Task Assignment & Check-In
  - Module 5: Health Vitals Log with Recharts
  - Module 6: SOS Emergency Alert (Socket.io real-time banner)
  - Module 7: Doctor Appointment Booking
  - Module 8: Family Chat & Caregiver Notes
- **Phase 3 (AI, Voice & Reporting):**
  - Module 9: AI Daily Summary (Gemini)
  - Module 10: Tamil Voice-Call Reminders (Twilio + Whisper)
  - Module 11: AI Health Records Assistant (RAG + MongoDB Vector Search)
  - Module 12: Care Agent (Gemini Function Calling + `AgentLog`)
  - Module 13: Adherence Report PDF
  - Module 14: Admin Analytics Dashboard
