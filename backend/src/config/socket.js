import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './env.js';

let ioInstance = null;

export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      socket.userId = null;
      return next();
    }
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      socket.userId = decoded.userId;
      return next();
    } catch {
      socket.userId = null;
      return next();
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    socket.on('join:train', ({ trainId, journeyDate }) => {
      if (trainId && journeyDate) {
        socket.join(`train:${trainId}:${journeyDate}`);
      }
    });
    socket.on('leave:train', ({ trainId, journeyDate }) => {
      if (trainId && journeyDate) {
        socket.leave(`train:${trainId}:${journeyDate}`);
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitTrainAvailabilityUpdate(trainId, journeyDate, payload) {
  if (!ioInstance || !trainId || !journeyDate) return;
  ioInstance.to(`train:${String(trainId)}:${journeyDate}`).emit('seat:availability_updated', payload);
  ioInstance.to(`train:${String(trainId)}:${journeyDate}`).emit('occupancyUpdated', payload);
}

export function emitTrainStatusUpdate(trainId, journeyDate, payload) {
  if (!ioInstance || !trainId) return;
  ioInstance.to(`train:${String(trainId)}:${journeyDate}`).emit('trainStatusUpdated', payload);
  ioInstance.emit('trainStatusUpdated', payload);
}

export function emitTrainDelayAlert(userId, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit('trainDelayAlert', payload);
}

export function emitPlatformUpdated(trainId, payload) {
  if (!ioInstance || !trainId) return;
  ioInstance.emit('platformUpdated', { trainId: String(trainId), ...payload });
}

export function emitJourneyInterruption(userId, payload) {
  if (!ioInstance) return;
  if (userId) {
    ioInstance.to(`user:${String(userId)}`).emit('journeyInterruption', payload);
  }
}

export function emitPassengerNotification(userId, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit('passengerNotification', payload);
}
