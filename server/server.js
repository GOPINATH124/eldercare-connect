const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');
const authRoutes = require('./routes/authRoutes');
const testRoutes = require('./routes/testRoutes');
const adminRoutes = require('./routes/adminRoutes');
const elderRoutes = require('./routes/elderRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const logRoutes = require('./routes/logRoutes');
const taskRoutes = require('./routes/taskRoutes');
const vitalRoutes = require('./routes/vitalRoutes');
const alertRoutes = require('./routes/alertRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const messageRoutes = require('./routes/messageRoutes');
const summaryRoutes = require('./routes/summaryRoutes');
const { startReminderJob } = require('./jobs/reminderJob');
const { startInactivityJob } = require('./jobs/inactivityJob');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables from .env
dotenv.config();

const app = express();

// Built-in and security/logging middleware
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());

// Health check route to verify the API is running
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'ElderCare Connect API running',
  });
});

// Authentication routes
app.use('/api/auth', authRoutes);

// Role-based access test routes
app.use('/api/test', testRoutes);

// Admin user management routes
app.use('/api/admin', adminRoutes);

// Elder profile routes
app.use('/api/elders', elderRoutes);

// Medicine schedule routes (nested under elder)
app.use('/api/elders/:elderId/medicines', medicineRoutes);

// Medicine logs and alerts routes
app.use('/api', logRoutes);

// Caregiver tasks and health vitals routes
app.use('/api', taskRoutes);
app.use('/api', vitalRoutes);

// Real-time SOS and alert management routes
app.use('/api', alertRoutes);

// Doctor appointments and family chat/notes routes
app.use('/api', appointmentRoutes);
app.use('/api', messageRoutes);

// AI daily summary route
app.use('/api', summaryRoutes);

// Central error handler (must be after all routes)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Create HTTP server so Socket.io can attach to it
const server = http.createServer(app);
initSocket(server);

// Start the server and cron jobs only after MongoDB connects
const startServer = async () => {
  await connectDB();
  startReminderJob();
  startInactivityJob();
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
