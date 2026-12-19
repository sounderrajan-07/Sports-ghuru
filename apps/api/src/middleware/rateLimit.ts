import { Request, Response } from 'express';
import rateLimit, { MemoryStore } from 'express-rate-limit';
import { config } from '../config/index.js';

function tooMany(res: Response, retryAfterSeconds?: number) {
  if (retryAfterSeconds && Number.isFinite(retryAfterSeconds)) {
    res.setHeader('Retry-After', String(Math.max(1, Math.ceil(retryAfterSeconds))));
  }
  return res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait before trying again.',
    },
  });
}

function handler(_req: Request, res: Response, _next: any, options: any) {
  const resetTime: Date | undefined = options?.resetTime;
  const retryAfter = resetTime ? (resetTime.getTime() - Date.now()) / 1000 : undefined;
  return tooMany(res, retryAfter);
}

// Shared stores so tests can reset counters between runs without weakening the
// limits themselves.
const apiStore = new MemoryStore();
const authStore = new MemoryStore();
const authAccountStore = new MemoryStore();
const publicWriteStore = new MemoryStore();

/**
 * Broad API ceiling per client IP. Stops scraping and bulk enumeration without
 * interfering with normal page usage (600 requests / minute is well above the
 * busiest page's API fan-out).
 */
export const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
  store: apiStore,
  // Uptime monitors and the sitemap are polled frequently; exempting them keeps
  // alerting reliable and avoids inflating the per-user budget.
  skip: (req: Request) => req.path === '/health' || req.path === '/sitemap.xml',
});

/**
 * Brute-force protection for credential endpoints, keyed by IP. The per-account
 * lockout in AuthService adds a second, IP-independent layer so distributed
 * attempts against one account still hit a wall.
 */
export const authLimiter = rateLimit({
  windowMs: config.rateLimit.authWindowMs,
  limit: config.rateLimit.authMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
  store: authStore,
  // Successful logins should not count toward the budget.
  skipSuccessfulRequests: true,
});

/**
 * Per-account credential throttle. Keyed on the submitted email rather than the
 * IP so rotating proxies do not reset the counter for a targeted account.
 */
export const authAccountLimiter = rateLimit({
  windowMs: config.rateLimit.authWindowMs,
  limit: config.rateLimit.authMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
  store: authAccountStore,
  skipSuccessfulRequests: true,
  validate: false,
  keyGenerator: (req: Request) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return email ? `acct:${email}` : `ip:${req.ip}`;
  },
});

/**
 * Public, unauthenticated write endpoints (trial requests, tournament
 * registration, athlete claims, contact forms). These are the cheapest way for
 * an attacker to spam the platform and fill the database.
 */
export const publicWriteLimiter = rateLimit({
  windowMs: config.rateLimit.publicWriteWindowMs,
  limit: config.rateLimit.publicWriteMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
  store: publicWriteStore,
});

/**
 * Test-only helper: clears in-memory counters so a verification run can assert
 * throttling without leaving the next run locked out. Not routable.
 */
export function resetRateLimitStores() {
  if (config.isProduction) return;
  for (const store of [apiStore, authStore, authAccountStore, publicWriteStore]) {
    try {
      store.resetAll();
    } catch {
      // Store not initialised yet; nothing to reset.
    }
  }
}