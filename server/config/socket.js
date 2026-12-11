const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Elder = require('../models/Elder');

let io = null;

// Initialize Socket.io on the HTTP server with JWT auth
const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
  });

  // Authenticate every socket connection using the JWT in handshake.auth.token
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error: token missing'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user || !user.isActive) {
        return next(new Error('Authentication error: user not found or inactive'));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error: invalid token'));
    }
  });

  // Join rooms for all elders linked to the authenticated user
  io.on('connection', async (socket) => {
    try {
      const user = socket.user;
      let filter = {};

      if (user.role !== 'admin') {
        filter = {
          $or: [
            { familyMembers: user._id },
            { caregivers: user._id },
            { doctor: user._id },
          ],
        };
      }

      const elders = await Elder.find(filter).select('_id');
      elders.forEach((elder) => {
        socket.join(`elder:${elder._id}`);
      });

      console.log(
        `Socket connected: ${user.email} (${elders.length} elder rooms joined)`
      );
    } catch (error) {
      console.error('Socket room join error:', error.message);
    }

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.user.email}`);
    });
  });

  return io;
};

// Emit an event to everyone in an elder's room
const emitToElder = (elderId, event, payload) => {
  if (!io) return;
  io.to(`elder:${elderId}`).emit(event, payload);
};

module.exports = { initSocket, emitToElder };
