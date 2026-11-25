import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

// Route imports
import { authRoutes } from './modules/auth/auth.routes.js';
import { academyRoutes } from './modules/academies/academies.routes.js';
import { trialRoutes } from './modules/trials/trials.routes.js';
import { subscriptionRoutes } from './modules/subscriptions/subscriptions.routes.js';
import { tournamentRoutes } from './modules/tournaments/tournaments.routes.js';
import { coachRoutes } from './modules/coaches/coaches.routes.js';
import { facilityRoutes } from './modules/facilities/facilities.routes.js';
import { campRoutes } from './modules/camps/camps.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { newsRoutes } from './modules/news/news.routes.js';
import { scoreRoutes } from './modules/scores/scores.routes.js';
import { eventRoutes } from './modules/events/events.routes.js';
import { athleteRoutes } from './modules/athletes/athletes.routes.js';
import { matchRoutes } from './modules/matches/matches.routes.js';

export function createApp() {
  const app = express();

  // Basic security and parsing
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: [config.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser(config.cookieSecret));

  // Global auth state identification
  app.use(authenticate);

  // Healthcheck endpoint
  app.get('/api/v1/health', (req, res) => {
    res.json({
      status: 'UP',
      service: 'Sports Ghuru API',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
    });
  });

  // Mount API modules
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/academies', academyRoutes);
  app.use('/api/v1/trials', trialRoutes);
  app.use('/api/v1/subscriptions', subscriptionRoutes);
  app.use('/api/v1/tournaments', tournamentRoutes);
  app.use('/api/v1/coaches', coachRoutes);
  app.use('/api/v1/facilities', facilityRoutes);
  app.use('/api/v1/camps', campRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/news', newsRoutes);
  app.use('/api/v1/scores', scoreRoutes);
  app.use('/api/v1/events', eventRoutes);
  app.use('/api/v1/athletes', athleteRoutes);
  app.use('/api/v1/matches', matchRoutes);

  // Global error handler
  app.use(errorHandler);

  return app;
}

