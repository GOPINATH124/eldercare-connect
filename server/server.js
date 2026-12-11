const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const testRoutes = require('./routes/testRoutes');
const { errorHandler } = require('./middleware/errorMiddleware');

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

// Central error handler (must be after all routes)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Start the server only after MongoDB connects
const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
