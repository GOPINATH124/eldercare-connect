const http = require('http');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');
const { startReminderJob } = require('./jobs/reminderJob');
const { startInactivityJob } = require('./jobs/inactivityJob');
const { startApprovalExpiryJob } = require('./jobs/approvalExpiryJob');
const app = require('./app');

// Load environment variables from .env
dotenv.config();

const PORT = process.env.PORT || 5000;

// Create HTTP server so Socket.io can attach to it
const server = http.createServer(app);
initSocket(server);

// Start the server and cron jobs only after MongoDB connects
const startServer = async () => {
  await connectDB();
  startReminderJob();
  startInactivityJob();
  startApprovalExpiryJob();
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
