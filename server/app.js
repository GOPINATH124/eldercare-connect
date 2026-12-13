const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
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
const voiceRoutes = require('./routes/voiceRoutes');
const documentRoutes = require('./routes/documentRoutes');
const agentRoutes = require('./routes/agentRoutes');
const reportRoutes = require('./routes/reportRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Built-in and security/logging middleware
app.use(cors());
app.use(helmet());
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use('/voice', express.static(path.join(__dirname, 'public', 'voice')));

// Health check route
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'ElderCare Connect API running',
  });
});

// Mount module routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/test', testRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/elders', elderRoutes);
app.use('/api/elders/:elderId/medicines', medicineRoutes);
app.use('/api', logRoutes);
app.use('/api', taskRoutes);
app.use('/api', vitalRoutes);
app.use('/api', alertRoutes);
app.use('/api', appointmentRoutes);
app.use('/api', messageRoutes);
app.use('/api', summaryRoutes);
app.use('/api', voiceRoutes);
app.use('/api', documentRoutes);
app.use('/api', agentRoutes);
app.use('/api', reportRoutes);

// Central error handler (must be after all routes)
app.use(errorHandler);

module.exports = app;
