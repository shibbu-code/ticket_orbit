import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import authRoutes from './routes/auth.routes.js';
import trainRoutes from './routes/train.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import waitingRoutes from './routes/waiting.routes.js';
import upgradeRoutes from './routes/upgrade.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import aiRoutes from './routes/ai.routes.js';
import journeyRoutes from './routes/journey.routes.js';
import servicesRoutes from './routes/services.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { UPLOADS_DIR } from './middleware/upload.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      service: 'ticket-orbit-part-1',
      status: 'UP',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/docs.json', (req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, code: 'RATE_LIMITED', message: 'Too many requests, please try again later.' },
  });

  app.use('/api/auth', apiLimiter, authRoutes);
  app.use('/api/trains', trainRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/waiting-list', waitingRoutes);
  app.use('/api/upgrades', upgradeRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/api/ai', aiRoutes);
  app.use('/api/journey', journeyRoutes);
  app.use('/api/services', servicesRoutes);
  app.use('/api/admin', apiLimiter, adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
