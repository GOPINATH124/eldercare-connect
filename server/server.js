const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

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

const PORT = process.env.PORT || 5000;

// Start the server only after MongoDB connects
const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
