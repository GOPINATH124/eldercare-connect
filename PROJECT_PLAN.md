# ElderCare Connect — Project Plan

**ElderCare Connect** is a MERN-stack final-year project designed to coordinate care for elderly individuals across **Family**, **Caregiver**, **Doctor**, and **Admin** roles.

## Tech Stack
- **Frontend:** React (Vite), Tailwind CSS, React Router, Axios, Socket.io-client
- **Backend:** Node.js, Express.js, MongoDB (Mongoose), JWT + bcrypt, Socket.io, `node-cron`
- **AI & Integrations:** Google Gemini API (Daily Summary)
- **Phase 2 (Later):** Twilio Voice Calls, RAG Medical Records Assistant, Autonomous Care Agent

---

## 1. Folder Structure

```text
eldercare-connect/
├── client/                         # React frontend (Vite)
│   ├── public/
│   ├── src/
│   │   ├── api/                    # Axios instance & API service modules
│   │   ├── components/             # Reusable UI components (Navbar, Sidebar, Cards, Modals)
│   │   ├── context/                # AuthContext, SocketContext
│   │   ├── hooks/                  # Custom hooks (useAuth, useSocket)
│   │   ├── pages/
│   │   │   ├── auth/               # Login, Register
│   │   │   ├── dashboard/          # Role-based dashboards (Family, Caregiver, Doctor, Admin)
│   │   │   ├── elders/             # Elder profile, vitals, medicines, tasks
│   │   │   └── sos/                # SOS alert view & history
│   │   ├── routes/                 # ProtectedRoute, RoleRoute
│   │   ├── utils/                  # Date formatters, role helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── server/                         # Node.js + Express backend
│   ├── config/
│   │   ├── db.js                   # MongoDB connection
│   │   └── gemini.js               # Gemini API client setup
│   ├── controllers/                # Route handlers
│   │   ├── authController.js
│   │   ├── elderController.js
│   │   ├── medicineController.js
│   │   ├── taskController.js
│   │   ├── vitalController.js
│   │   ├── sosController.js
│   │   ├── summaryController.js
│   │   └── userController.js
│   ├── jobs/
│   │   ├── medicineCron.js         # node-cron job for medicine reminders
│   │   └── summaryCron.js          # node-cron job for daily Gemini summaries
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT verification
│   │   ├── roleMiddleware.js       # Role-based access control (RBAC)
│   │   └── errorMiddleware.js      # Centralized error handler
│   ├── models/                     # Mongoose schemas
│   │   ├── User.js
│   │   ├── Elder.js
│   │   ├── Medicine.js
│   │   ├── MedicineLog.js
│   │   ├── Task.js
│   │   ├── Vital.js
│   │   ├── SosAlert.js
│   │   └── DailySummary.js
│   ├── routes/                     # Express routers
│   │   ├── authRoutes.js
│   │   ├── elderRoutes.js
│   │   ├── medicineRoutes.js
│   │   ├── taskRoutes.js
│   │   ├── vitalRoutes.js
│   │   ├── sosRoutes.js
│   │   ├── summaryRoutes.js
│   │   └── userRoutes.js
│   ├── sockets/
│   │   └── socketHandler.js        # Socket.io rooms & SOS/reminder events
│   ├── utils/                      # Helper functions
│   ├── .env
│   ├── package.json
│   └── server.js                   # Entry point (Express + HTTP + Socket.io)
│
├── PROJECT_PLAN.md
└── README.md
```

---

## 2. MongoDB Collections

| Collection | Key Fields | Purpose |
| :--- | :--- | :--- |
| **`users`** | `_id`, `name`, `email`, `passwordHash`, `role` (`family` \| `caregiver` \| `doctor` \| `admin`), `phone`, `isActive`, `createdAt` | Stores all platform users and their role-based access level. |
| **`elders`** | `_id`, `name`, `age`, `gender`, `bloodGroup`, `medicalConditions` (`[String]`), `allergies` (`[String]`), `emergencyContacts` (`[{ name, phone, relation }]`), `familyIds` (`[ObjectId]`), `caregiverIds` (`[ObjectId]`), `doctorId` (`ObjectId`), `createdAt` | Core elder profile linked to assigned family members, caregivers, and doctor. |
| **`medicines`** | `_id`, `elderId` (`ObjectId`), `name`, `dosage`, `frequency`, `scheduleTimes` (`[String]` e.g. `["08:00", "20:00"]`), `startDate`, `endDate`, `instructions`, `isActive`, `prescribedBy` (`ObjectId`) | Medication schedules monitored by `node-cron`. |
| **`medicinelogs`** | `_id`, `medicineId` (`ObjectId`), `elderId` (`ObjectId`), `scheduledTime`, `status` (`pending` \| `taken` \| `missed`), `takenAt`, `loggedBy` (`ObjectId`) | Tracks adherence for each scheduled dose. |
| **`tasks`** | `_id`, `elderId` (`ObjectId`), `assignedTo` (`ObjectId`), `createdBy` (`ObjectId`), `title`, `description`, `dueTime`, `priority` (`low` \| `medium` \| `high`), `status` (`pending` \| `in_progress` \| `completed`), `completedAt` | Daily caregiver tasks and routines. |
| **`vitals`** | `_id`, `elderId` (`ObjectId`), `recordedBy` (`ObjectId`), `bloodPressure` (`{ systolic, diastolic }`), `heartRate`, `bloodSugar`, `temperature`, `oxygenLevel`, `notes`, `recordedAt` | Time-series health vitals for monitoring and AI summaries. |
| **`sosalerts`** | `_id`, `elderId` (`ObjectId`), `triggeredBy` (`ObjectId`), `location` (`String`), `message`, `status` (`active` \| `acknowledged` \| `resolved`), `acknowledgedBy` (`ObjectId`), `resolvedAt`, `createdAt` | Real-time emergency alerts broadcast via Socket.io. |
| **`dailysummaries`** | `_id`, `elderId` (`ObjectId`), `date`, `summaryText`, `highlights` (`[String]`), `alerts` (`[String]`), `generatedBy` (`gemini`), `createdAt` | AI-generated daily health & care summaries. |

---

## 3. API List

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user (Public)
- `POST /api/auth/login` — Login and receive JWT (Public)
- `GET /api/auth/me` — Get current logged-in user profile (Authenticated)

### Users & Admin (`/api/users`)
- `GET /api/users` — List all users, filter by role (Admin)
- `PATCH /api/users/:id/status` — Activate/deactivate user account (Admin)
- `GET /api/users/caregivers` — List available caregivers (Family, Admin)
- `GET /api/users/doctors` — List available doctors (Family, Admin)

### Elder Profiles (`/api/elders`)
- `POST /api/elders` — Create an elder profile (Family, Admin)
- `GET /api/elders` — Get elders assigned to the logged-in user (All roles, scoped)
- `GET /api/elders/:id` — Get single elder profile details (Assigned Family, Caregiver, Doctor, Admin)
- `PUT /api/elders/:id` — Update elder profile & emergency contacts (Family, Admin)
- `PATCH /api/elders/:id/assign` — Assign caregiver or doctor to elder (Family, Admin)

### Medicine Scheduler (`/api/medicines`)
- `POST /api/medicines` — Add a medicine schedule (Doctor, Family)
- `GET /api/medicines/elder/:elderId` — List medicines for an elder (All assigned roles)
- `PUT /api/medicines/:id` — Update medicine schedule (Doctor, Family)
- `DELETE /api/medicines/:id` — Deactivate/delete medicine (Doctor, Family)
- `GET /api/medicines/logs/:elderId` — Get medicine adherence logs (All assigned roles)
- `PATCH /api/medicines/logs/:logId` — Mark dose as `taken` or `missed` (Caregiver, Family)

### Caregiver Tasks (`/api/tasks`)
- `POST /api/tasks` — Create a task for a caregiver (Family, Doctor, Admin)
- `GET /api/tasks/elder/:elderId` — List tasks for an elder (All assigned roles)
- `PATCH /api/tasks/:id/status` — Update task status (`pending`, `in_progress`, `completed`) (Caregiver, Family)
- `DELETE /api/tasks/:id` — Delete a task (Family, Admin)

### Vitals (`/api/vitals`)
- `POST /api/vitals` — Log new vitals reading (Caregiver, Family, Doctor)
- `GET /api/vitals/elder/:elderId` — Get vitals history for an elder (All assigned roles)

### SOS Alerts (`/api/sos`)
- `POST /api/sos` — Trigger an SOS alert & emit Socket.io event (All assigned roles)
- `GET /api/sos/elder/:elderId` — Get SOS alert history (All assigned roles)
- `PATCH /api/sos/:id/acknowledge` — Acknowledge an active SOS alert (Family, Caregiver, Doctor)
- `PATCH /api/sos/:id/resolve` — Resolve an SOS alert (Family, Caregiver, Doctor)

### Gemini Daily Summary (`/api/summaries`)
- `POST /api/summaries/generate/:elderId` — Manually trigger Gemini daily summary (Family, Doctor, Admin)
- `GET /api/summaries/elder/:elderId` — Fetch daily summaries for an elder (All assigned roles)

---

## 4. 10-Day Implementation Plan

| Day | Focus Area | Key Deliverables |
| :--- | :--- | :--- |
| **Day 1** | **Project Setup & Auth** | Initialize `client/` (Vite + React + Tailwind) and `server/` (Express + Mongoose). Set up MongoDB connection, `User` model, JWT auth (`/register`, `/login`, `/me`), and RBAC middleware. |
| **Day 2** | **Frontend Auth & Layouts** | Build Login/Register pages, `AuthContext`, `ProtectedRoute`, `RoleRoute`, and base dashboard layout with role-based navigation. |
| **Day 3** | **Elder Profiles & Assignments** | Implement `Elder` model, CRUD APIs, caregiver/doctor assignment, and frontend Elder Profile creation/view pages. |
| **Day 4** | **Medicine Scheduler & `node-cron`** | Implement `Medicine` and `MedicineLog` models, CRUD APIs, and `medicineCron.js` to generate pending logs and emit reminders at scheduled times. |
| **Day 5** | **Caregiver Tasks** | Implement `Task` model, task APIs, and Caregiver/Family task management UI with status updates. |
| **Day 6** | **Vitals Tracking** | Implement `Vital` model, vitals logging APIs, and frontend vitals entry form + history table/charts. |
| **Day 7** | **SOS Alerts with Socket.io** | Set up Socket.io server & `SocketContext`, `SosAlert` model, real-time SOS trigger/acknowledge/resolve flow, and live alert banner. |
| **Day 8** | **Gemini Daily Summary** | Integrate Google Gemini API, build `summaryController.js` and `summaryCron.js` to aggregate vitals, medicine logs, and tasks into a daily summary. |
| **Day 9** | **Role Dashboards & Polish** | Finalize tailored dashboards for Family, Caregiver, Doctor, and Admin; add loading states, error handling, and responsive UI polish. |
| **Day 10** | **Testing, Docs & Demo Prep** | End-to-end testing of all roles, cron jobs, Socket.io SOS, and Gemini summaries; update `README.md` with setup instructions and demo script. |
