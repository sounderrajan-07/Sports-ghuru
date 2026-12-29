import express, { NextFunction, Request, Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { config } from './config/index.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { prisma } from './utils/prisma.js';

// Route imports
import { authRoutes } from './modules/auth/auth.routes.js';
import { academyRoutes } from './modules/academies/academies.routes.js';
import { trialRoutes } from './modules/trials/trials.routes.js';
import { subscriptionRoutes } from './modules/subscriptions/subscriptions.routes.js';
import { tournamentRoutes } from './modules/tournaments/tournaments.routes.js';
import { auctionRoutes } from './modules/auctions/auctions.routes.js';
import { coachRoutes } from './modules/coaches/coaches.routes.js';
import { facilityRoutes } from './modules/facilities/facilities.routes.js';
import { campRoutes } from './modules/camps/camps.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { newsRoutes } from './modules/news/news.routes.js';
import { scoreRoutes } from './modules/scores/scores.routes.js';
import { eventRoutes } from './modules/events/events.routes.js';
import { athleteRoutes } from './modules/athletes/athletes.routes.js';
import { matchRoutes } from './modules/matches/matches.routes.js';
import { notificationRoutes } from './modules/notifications/notifications.routes.js';
import { academyOsRoutes } from './modules/academy-os/academy-os.routes.js';
import { coachOsRoutes } from './modules/coach-os/coach-os.routes.js';
import { tournamentOsRoutes } from './modules/tournament-os/tournament-os.routes.js';
import { courseRoutes } from './modules/courses/courses.routes.js';
import { officialRoutes } from './modules/officials/officials.routes.js';
import { scorerRoutes } from './modules/scorers/scorers.routes.js';
import { curationRoutes } from './modules/curation/curation.routes.js';
import { aiStudioRoutes } from './modules/ai-studio/ai-studio.routes.js';
import { inviteRoutes } from './modules/invites/invites.routes.js';
import { getPublicSettingsPayload } from './modules/settings/settings.service.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp() {
  const app = express();

  // Correct client IPs behind a single load balancer/CDN hop. Without this,
  // rate limiting would bucket every user under the proxy's address.
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  // Correlation id for every request; echoed to the client for support/debugging.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
    (req as any).id = id;
    res.setHeader('X-Request-Id', id);
    next();
  });

  // Compress JSON/text responses (large win on mobile data connections).
  app.use(compression());

  // Short-lived caching for public, read-mostly GETs. Authenticated/private
  // payloads (notifications, portals) are never marked cacheable here.
  app.use('/api/v1/news', (req, res, next) => {
    if (req.method === 'GET') res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    next();
  });
  app.use('/api/v1/scores', (req, res, next) => {
    if (req.method === 'GET') res.setHeader('Cache-Control', 'public, max-age=5, stale-while-revalidate=10');
    next();
  });

  // Security headers. CSP is strict because this origin only serves JSON/XML;
  // it must never become a document origin.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'none'"],
          'frame-ancestors': ["'none'"],
          'base-uri': ["'none'"],
          'form-action': ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: config.isProduction ? { maxAge: 15552000, includeSubDomains: true, preload: false } : false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Same-origin/non-browser clients (curl, server-to-server) send no Origin.
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (config.corsOrigins.includes(normalized)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      maxAge: 600,
    })
  );

  // Bounded request bodies: unbounded JSON parsing is both a memory DoS vector
  // and an input-validation bypass for size-limited schemas.
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '64kb' }));
  app.use(cookieParser(config.cookieSecret));

  // CSRF defence-in-depth for cookie-authenticated writes. SameSite=Lax already
  // blocks cross-site form posts; this makes the intent explicit and fails
  // closed if a browser ever sends an unexpected Origin.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!MUTATING_METHODS.has(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    const normalized = String(origin).replace(/\/$/, '');
    if (config.corsOrigins.includes(normalized)) return next();
    return res.status(403).json({
      success: false,
      error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Request origin is not allowed' },
    });
  });

  // Global auth state identification
  app.use(authenticate);

  // Global API rate ceiling (health checks are exempt so monitoring is reliable).
  app.use('/api/v1', apiLimiter);

  // Healthcheck endpoint
  app.get('/api/v1/health', (req, res) => {
    res.json({
      status: 'UP',
      service: 'Sports Ghuru API',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
    });
  });

  // Dynamic sitemap for SEO: static sections + live slugs from the DB.
  // (Serve/rewrite this at the web origin in production, e.g. /sitemap.xml -> API.)
  app.get('/sitemap.xml', async (_req, res) => {
    const base = (config.frontendUrl || '').replace(/\/$/, '');
    const esc = (u: string) => u.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const urls: Array<{ loc: string; lastmod?: Date }> = [
      '/', '/academies', '/athletes', '/leaderboards', '/tournaments', '/news',
      '/scores', '/events', '/coaches', '/facilities', '/camps', '/courses',
    ].map((loc) => ({ loc }));
    try {
      const [academies, news, tournaments] = await Promise.all([
        prisma.academy.findMany({ where: { verificationStatus: 'APPROVED' }, select: { slug: true, updatedAt: true } }),
        prisma.newsArticle.findMany({ select: { slug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' }, take: 5000 }),
        prisma.tournament.findMany({ where: { status: { not: 'CANCELLED' } }, select: { slug: true, createdAt: true } }),
      ]);
      academies.forEach((a) => urls.push({ loc: `/academies/${a.slug}`, lastmod: a.updatedAt }));
      news.forEach((n) => urls.push({ loc: `/news/${n.slug}`, lastmod: n.updatedAt }));
      tournaments.forEach((t) => urls.push({ loc: `/tournaments/${t.slug}`, lastmod: t.createdAt }));
    } catch {
      // Fall through with static sections only.
    }
    const body =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
        .map(
          ({ loc, lastmod }) =>
            `  <url><loc>${esc(base + loc)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`,
        )
        .join('\n') +
      `\n</urlset>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.status(200).send(body);
  });

  // Mount API modules
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/academies', academyRoutes);
  app.use('/api/v1/trials', trialRoutes);
  app.use('/api/v1/subscriptions', subscriptionRoutes);
  // Auctions first: two-segment /:id/auction paths must win over /:slug.
  app.use('/api/v1/tournaments', auctionRoutes);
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
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/academy-os', academyOsRoutes);
  app.use('/api/v1/coach-os', coachOsRoutes);
  app.use('/api/v1/tournament-os', tournamentOsRoutes);
  app.use('/api/v1/courses', courseRoutes);
  app.use('/api/v1/officials', officialRoutes);
  app.use('/api/v1/scorers', scorerRoutes);
  app.use('/api/v1/curation', curationRoutes);
  app.use('/api/v1/ai-studio', aiStudioRoutes);
  app.use('/api/v1/invites', inviteRoutes);

  // Read-only public platform settings (includes Phase 1 animation kill-switch & per-sport flags)
  app.get('/api/v1/settings/public', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      const data = await getPublicSettingsPayload();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  // JSON 404 instead of Express' HTML error page (avoids leaking the stack).
  app.use(notFoundHandler);

  // Global error handler
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
