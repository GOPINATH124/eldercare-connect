# ElderCare Connect — REST API & Socket.io Documentation

## Standard Response Format
Every HTTP endpoint returns JSON in the following format:
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```
Protected endpoints require the header: `Authorization: Bearer <jwt_token>`.

---

## REST Endpoints

| Module | Method | URL | Allowed Roles | Request Body | Sample Success Response |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Health | `GET` | `/api/health` | Public | — | `{ "status": "ok", "message": "ElderCare Connect API running" }` |
| Auth | `POST` | `/api/auth/register` | Public (`family`, `caregiver`, `doctor`) | `{ "name", "email", "password", "phone", "role" }` | `{ "success": true, "message": "User registered successfully", "data": { "token", "user" } }` |
| Auth | `POST` | `/api/auth/login` | Public | `{ "email", "password" }` | `{ "success": true, "message": "Login successful", "data": { "token", "user" } }` |
| Auth | `GET` | `/api/auth/me` | Authenticated | — | `{ "success": true, "message": "User profile fetched successfully", "data": { "user" } }` |
| Users | `GET` | `/api/users/lookup` | `family`, `admin` | Query: `?email=&role=caregiver\|doctor` | `{ "success": true, "message": "User found", "data": { "user": { "id", "name", "role" } } }` |
| Elders | `POST` | `/api/elders` | `family` | `{ "name", "age", "gender", "address", "conditions", "allergies", "emergencyContacts" }` | `{ "success": true, "message": "Elder profile created successfully", "data": { "elder" } }` |
| Elders | `GET` | `/api/elders` | Authenticated (scoped; `admin` gets all) | — | `{ "success": true, "message": "Elders fetched successfully", "data": { "elders": [] } }` |
| Elders | `GET` | `/api/elders/:id` | Linked user / `admin` | — | `{ "success": true, "message": "Elder profile fetched successfully", "data": { "elder" } }` |
| Elders | `PUT` | `/api/elders/:id` | Linked `family` / `admin` | `{ "name", "age", "conditions", ... }` | `{ "success": true, "message": "Elder profile updated successfully", "data": { "elder" } }` |
| Elders | `DELETE` | `/api/elders/:id` | Creator `family` / `admin` | — | `{ "success": true, "message": "Elder profile deleted successfully", "data": null }` |
| Elders | `PUT` | `/api/elders/:id/assign-caregiver` | Linked `family` / `admin` | `{ "caregiverId" }` | `{ "success": true, "message": "Caregiver assigned successfully", "data": { "elder" } }` |
| Elders | `PUT` | `/api/elders/:id/assign-doctor` | Linked `family` / `admin` | `{ "doctorId" }` | `{ "success": true, "message": "Doctor assigned successfully", "data": { "elder" } }` |
| Medicines | `POST` | `/api/elders/:elderId/medicines` | Linked `family`, `doctor`, `admin` | `{ "name", "dosage", "times": ["08:00"], "startDate", "endDate", "instructions" }` | `{ "success": true, "message": "Medicine added successfully", "data": { "medicine" } }` |
| Medicines | `GET` | `/api/elders/:elderId/medicines` | Linked user / `admin` | Query: `?active=true` | `{ "success": true, "message": "Medicines fetched successfully", "data": { "medicines": [] } }` |
| Medicines | `GET` | `/api/elders/:elderId/medicines/:medicineId` | Linked user / `admin` | — | `{ "success": true, "message": "Medicine fetched successfully", "data": { "medicine" } }` |
| Medicines | `PUT` | `/api/elders/:elderId/medicines/:medicineId` | Linked `family`, `doctor`, `admin` | `{ "dosage", "times", "active", ... }` | `{ "success": true, "message": "Medicine updated successfully", "data": { "medicine" } }` |
| Medicines | `DELETE` | `/api/elders/:elderId/medicines/:medicineId` | Linked `family`, `admin` | — | `{ "success": true, "message": "Medicine deactivated successfully", "data": { "medicine" } }` |
| Logs | `GET` | `/api/elders/:elderId/logs` | Linked user / `admin` | Query: `?date=YYYY-MM-DD&from=YYYY-MM-DD&to=YYYY-MM-DD&status=` | `{ "success": true, "message": "Medicine logs fetched successfully", "data": { "logs": [] } }` |
| Logs | `PUT` | `/api/logs/:logId/taken` | Linked `family`, `caregiver`, `admin` | — | `{ "success": true, "message": "Dose marked as taken", "data": { "log" } }` |
| Alerts | `GET` | `/api/elders/:elderId/alerts` | Linked user / `admin` | — | `{ "success": true, "message": "Alerts fetched successfully", "data": { "alerts": [] } }` |
| Alerts | `POST` | `/api/elders/:elderId/sos` | Linked user / `admin` | `{ "message" }` (optional) | `{ "success": true, "message": "SOS alert triggered successfully", "data": { "alert" } }` |
| Alerts | `GET` | `/api/alerts` | Authenticated (scoped) | Query: `?status=&type=` | `{ "success": true, "message": "Alerts fetched successfully", "data": { "alerts": [] } }` |
| Alerts | `PUT` | `/api/alerts/:alertId/acknowledge` | Linked user / `admin` | — | `{ "success": true, "message": "Alert acknowledged", "data": { "alert" } }` |
| Alerts | `PUT` | `/api/alerts/:alertId/resolve` | Linked user / `admin` | — | `{ "success": true, "message": "Alert resolved", "data": { "alert" } }` |
| Tasks | `POST` | `/api/elders/:elderId/tasks` | Linked `family`, `admin` | `{ "title", "description", "assignedTo", "dueTime" }` | `{ "success": true, "message": "Task created successfully", "data": { "task" } }` |
| Tasks | `GET` | `/api/elders/:elderId/tasks` | Linked user / `admin` | Query: `?status=&date=YYYY-MM-DD` | `{ "success": true, "message": "Tasks fetched successfully", "data": { "tasks": [] } }` |
| Tasks | `PUT` | `/api/tasks/:taskId` | Linked `family`, `admin` | `{ "title", "description", "dueTime", "assignedTo" }` | `{ "success": true, "message": "Task updated successfully", "data": { "task" } }` |
| Tasks | `PUT` | `/api/tasks/:taskId/complete` | Assigned `caregiver`, `admin` | `{ "notes" }` (optional) | `{ "success": true, "message": "Task marked as done", "data": { "task" } }` |
| Tasks | `DELETE` | `/api/tasks/:taskId` | Linked `family`, `admin` | — | `{ "success": true, "message": "Task deleted successfully", "data": null }` |
| Tasks | `GET` | `/api/tasks/my` | `caregiver` | — | `{ "success": true, "message": "My pending tasks fetched successfully", "data": { "tasks": [] } }` |
| Vitals | `POST` | `/api/elders/:elderId/vitals` | Linked `caregiver`, `family`, `doctor`, `admin` | `{ "type", "value", "value2", "unit", "notes" }` | `{ "success": true, "message": "Vital recorded successfully", "data": { "vital" } }` |
| Vitals | `GET` | `/api/elders/:elderId/vitals` | Linked user / `admin` | Query: `?type=&from=YYYY-MM-DD&to=YYYY-MM-DD` | `{ "success": true, "message": "Vitals fetched successfully", "data": { "vitals": [] } }` |
| Vitals | `GET` | `/api/elders/:elderId/vitals/latest` | Linked user / `admin` | — | `{ "success": true, "message": "Latest vitals fetched successfully", "data": { "latest": {} } }` |
| Vitals | `DELETE` | `/api/vitals/:vitalId` | Linked `family`, `admin` | — | `{ "success": true, "message": "Vital record deleted successfully", "data": null }` |
| Appointments | `POST` | `/api/elders/:elderId/appointments` | Linked `family`, `admin` | `{ "dateTime", "reason" }` | `{ "success": true, "message": "Appointment requested successfully", "data": { "appointment" } }` |
| Appointments | `GET` | `/api/elders/:elderId/appointments` | Linked user / `admin` | Query: `?status=` | `{ "success": true, "message": "Appointments fetched successfully", "data": { "appointments": [] } }` |
| Appointments | `GET` | `/api/appointments/my` | `doctor`, `family`, `admin` | — | `{ "success": true, "message": "My appointments fetched successfully", "data": { "appointments": [] } }` |
| Appointments | `PUT` | `/api/appointments/:id/confirm` | Assigned `doctor` | — | `{ "success": true, "message": "Appointment confirmed", "data": { "appointment" } }` |
| Appointments | `PUT` | `/api/appointments/:id/complete` | Assigned `doctor` | `{ "doctorNotes" }` (optional) | `{ "success": true, "message": "Appointment marked as completed", "data": { "appointment" } }` |
| Appointments | `PUT` | `/api/appointments/:id/cancel` | Requester `family`, assigned `doctor`, `admin` | — | `{ "success": true, "message": "Appointment cancelled", "data": { "appointment" } }` |
| Messages | `POST` | `/api/elders/:elderId/messages` | Linked user (`note` only `caregiver`/`doctor`) | `{ "text", "type": "chat" }` | `{ "success": true, "message": "Message sent successfully", "data": { "message" } }` |
| Messages | `GET` | `/api/elders/:elderId/messages` | Linked user / `admin` | Query: `?page=1&limit=30&type=` | `{ "success": true, "message": "Messages fetched successfully", "data": { "messages": [], "pagination": {} } }` |
| Messages | `DELETE` | `/api/messages/:messageId` | Sender / `admin` | — | `{ "success": true, "message": "Message deleted successfully", "data": null }` |
| Summary | `GET` | `/api/elders/:elderId/summary` | Linked user / `admin` | Query: `?days=1&language=en` | `{ "success": true, "message": "Daily summary generated successfully", "data": { "summary", "concerns", "source", "generatedAt", "stats", "disclaimer" } }` |
| Voice | `PUT` | `/api/elders/:id/voice-settings` | Linked `family`, `admin` | `{ "phone", "enabled", "language", "sayMedicineNames", "consentGiven" }` | `{ "success": true, "message": "Voice settings updated", "data": { "phone", "voiceReminders" } }` |
| Voice | `POST` | `/api/elders/:id/voice-test` | Linked `family`, `admin` | — | `{ "success": true, "message": "Test call queued", "data": { "phone", "callSid" } }` |
| Voice | `GET` | `/api/elders/:id/voice-calls` | Linked `family`, `admin` | — | `{ "success": true, "message": "Voice calls fetched successfully", "data": { "phone", "calls": [] } }` |
| Voice | `POST` | `/api/voice/twiml/:logId` | Twilio Webhook (`X-Twilio-Signature`) | Form-encoded | TwiML `<Response><Gather>...</Gather></Response>` (`dtmf` or `dtmf speech`) |
| Voice | `POST` | `/api/voice/gather/:logId` | Twilio Webhook (`X-Twilio-Signature`) | `Digits`, `SpeechResult`, `Confidence`, `CallSid` | TwiML thank-you / repeat |
| Voice | `POST` | `/api/voice/status` | Twilio Webhook (`X-Twilio-Signature`) | `CallSid`, `CallStatus` | `200 OK` |
| Documents | `POST` | `/api/elders/:elderId/documents` | Linked `family`, `doctor`, `admin` | Multipart (`file`, `title`, `type`) | `{ "success": true, "message": "Document uploaded and indexed successfully", "data": { "document" } }` |
| Documents | `GET` | `/api/elders/:elderId/documents` | Linked user / `admin` | — | `{ "success": true, "message": "Documents fetched successfully", "data": { "documents": [] } }` |
| Documents | `GET` | `/api/documents/:id/file` | Linked user / `admin` | — | Decrypted PDF/TXT file stream |
| Documents | `DELETE` | `/api/documents/:id` | Uploader's `family`, uploading `doctor`, `admin` | — | `{ "success": true, "message": "Document deleted successfully", "data": null }` |
| RAG | `POST` | `/api/elders/:elderId/ask` | Linked user / `admin` (max 20/hr) | `{ "question", "language": "en" \| "ta" }` | `{ "success": true, "message": "Answer generated from uploaded records", "data": { "answer", "sources": [{ "number", "documentId", "documentTitle", "chunkIndex", "snippet" }], "found", "source", "disclaimer" } }` |
| RAG | `GET` | `/api/elders/:elderId/questions` | Linked user / `admin` (own history) | — | `{ "success": true, "message": "Question history fetched successfully", "data": { "questions": [] } }` |
| RAG | `PUT` | `/api/questions/:id/feedback` | Question owner | `{ "helpful": true }` | `{ "success": true, "message": "Feedback saved", "data": { "question" } }` |
| Agent | `POST` | `/api/elders/:id/agent/run` | Linked `family`, `admin` | `{ "language": "en" \| "ta" }` | `{ "success": true, "message": "Care Agent run completed", "data": { "runId", "status" } }` |
| Agent | `GET` | `/api/elders/:id/agent/runs` | Linked user / `admin` | — | `{ "success": true, "message": "Agent runs fetched successfully", "data": { "runs": [] } }` |
| Agent | `GET` | `/api/agent/runs/:id` | Linked user / `admin` | — | `{ "success": true, "message": "Agent run fetched successfully", "data": { "run", "steps": [] } }` |
| Approvals | `GET` | `/api/elders/:id/approvals` | Linked `family`, `admin` | Query: `?status=pending` | `{ "success": true, "message": "Approvals fetched successfully", "data": { "approvals": [] } }` |
| Approvals | `PUT` | `/api/approvals/:id/approve` | Linked `family`, `admin` | — | `{ "success": true, "message": "Approval accepted and appointment requested", "data": { "approval", "appointment" } }` |
| Approvals | `PUT` | `/api/approvals/:id/reject` | Linked `family`, `admin` | — | `{ "success": true, "message": "Approval rejected", "data": { "approval" } }` |
| Reports | `GET` | `/api/elders/:elderId/reports/adherence` | Linked `family`, `doctor`, `admin` | Query: `?days=7\|30\|90&language=en\|ta` | `{ "success": true, "message": "Adherence report generated successfully", "data": { "elder", "period", "overall", "perMedicine", "byPartOfDay", "dailyGrid", "missedList", "confirmation", "alerts", "tasks", "vitals", "reportId" } }` |
| Reports | `GET` | `/api/elders/:elderId/reports/adherence.pdf` | Linked `family`, `doctor`, `admin` | Query: `?days=7\|30\|90&language=en\|ta` | `application/pdf` stream (`eldercare-<slug>-adherence-<date>.pdf`) |
| Admin | `GET` | `/api/admin/users` | `admin` | Query: `?role=&isActive=&page=1&limit=20` | `{ "success": true, "message": "Users fetched successfully", "data": { "users": [], "pagination": {} } }` |
| Admin | `POST` | `/api/admin/users` | `admin` | `{ "name", "email", "password", "phone", "role" }` | `{ "success": true, "message": "User created successfully", "data": { "user" } }` |
| Admin | `PUT` | `/api/admin/users/:id/status` | `admin` | `{ "isActive": true }` | `{ "success": true, "message": "User activated successfully", "data": { "user" } }` |
| Admin | `GET` | `/api/admin/elders` | `admin` | Query: `?page=1&limit=20` | `{ "success": true, "message": "Elders fetched successfully", "data": { "elders": [], "pagination": {} } }` |
| Admin | `GET` | `/api/admin/stats` | `admin` | — | `{ "success": true, "message": "Admin stats fetched successfully", "data": { "usersByRole", "totalElders", "adherence", "alertsPerWeek", "alertsByType", "openAlerts", "appointmentsByStatus", "tasksCompletionRate" } }` |
| Admin | `GET` | `/api/admin/stats/adherence-by-elder` | `admin` | — | `{ "success": true, "message": "Adherence by elder fetched successfully", "data": { "elders": [] } }` |

---

## Socket.io Real-Time Events
Connect with `{ auth: { token: "<jwt>" } }`. The server automatically joins rooms named `elder:<elderId>` for every elder linked to the user.

| Event | Trigger | Payload |
| :--- | :--- | :--- |
| `alert:new` | SOS triggered, rule-based `missed_dose`, or `inactivity` alert | `Alert` document |
| `alert:updated` | Alert `acknowledged` or `resolved` | Updated `Alert` document |
| `message:new` | New chat message or caregiver/doctor note | `Message` document (with `sender.name` and `sender.role`) |
| `appointment:updated` | Appointment requested, confirmed, completed, or cancelled | `Appointment` document |
