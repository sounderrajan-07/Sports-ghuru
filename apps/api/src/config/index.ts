import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

/**
 * Security hardening (fail-closed): in production the API refuses to boot with
 * missing, default or weak signing secrets. Previously every secret silently
 * fell back to a value committed in this repository, which meant a missing env
 * var produced forgeable session tokens instead of a visible error.
 */
function requireSecret(name: string, envValue: string | undefined, devFallback: string): string {
  const value = envValue?.trim();

  if (isProduction) {
    if (!value) {
      throw new Error(
        `SECURITY: ${name} must be set in production. Refusing to start with a development fallback.`
      );
    }
    if (value.length < 32) {
      throw new Error(`SECURITY: ${name} must be at least 32 characters long in production.`);
    }
    // Catches copied .env.example values and every placeholder style we ship.
    if (/(change[-_ ]?me|replace[-_ ]?with|placeholder|example|super[-_ ]?secret|password|sports-ghuru|secret)/i.test(value)) {
      throw new Error(
        `SECURITY: ${name} looks like a placeholder value. Generate one with e.g. \`openssl rand -base64 48\`.`
      );
    }
    if (value === devFallback) {
      throw new Error(`SECURITY: ${name} must not reuse the development fallback in production.`);
    }
    return value;
  }

  // Non-production: keep contributors unblocked, but never the production secret.
  return value || devFallback;
}

const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

// Comma separated allowlist, e.g. "https://sportsghuru.in,https://www.sportsghuru.in".
// Always includes the primary FRONTEND_URL and the local Vite origin in dev.
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOrigins = [...new Set([
  frontendUrl,
  ...configuredOrigins,
  ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
])];

// Payments run in explicit mock mode outside production. In production the app
// must verify real Razorpay signatures; mock activation is refused.
const paymentsMode = (process.env.PAYMENTS_MODE || (isProduction ? 'razorpay' : 'mock')).toLowerCase() as
  | 'mock'
  | 'razorpay';

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  isProduction,
  isTest,
  frontendUrl,
  corsOrigins,
  // Behind a load balancer/CDN we must trust exactly one proxy hop so that
  // req.ip (used for rate limiting) is the client address, not the proxy's.
  trustProxy: process.env.TRUST_PROXY === 'true' ? 1 : false,
  jwtSecret: requireSecret('JWT_SECRET', process.env.JWT_SECRET, 'sports-ghuru-dev-jwt-secret-chennai-2026'),
  jwtIssuer: process.env.JWT_ISSUER || 'sports-ghuru-api',
  jwtAudience: process.env.JWT_AUDIENCE || 'sports-ghuru-web',
  sessionExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  cookieSecret: requireSecret('COOKIE_SECRET', process.env.COOKIE_SECRET, 'sports-ghuru-cookie-secret-chennai'),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
  cookieName: 'sports_ghuru_token',
  rateLimit: {
    // Global ceiling per IP across the API (protects against scraping/enumeration).
    windowMs: 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX || 600),
    // Auth endpoints: strict, per IP + account identifier.
    authWindowMs: 15 * 60 * 1000,
    authMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 10),
    // Public unauthenticated write forms (trial requests, tournament signup...).
    publicWriteWindowMs: 60 * 60 * 1000,
    publicWriteMax: Number(process.env.PUBLIC_WRITE_RATE_LIMIT_MAX || 20),
  },
  paymentsMode,
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || (isProduction ? '' : 'rzp_test_sportsghuru_demo'),
    keySecret: process.env.RAZORPAY_KEY_SECRET || (isProduction ? '' : 'demo_secret_key_sportsghuru'),
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || (isProduction ? '' : 'demo_webhook_secret'),
  },
};

// Startup sanity check: production must have a payment mode it can actually verify.
if (isProduction) {
  if (paymentsMode === 'razorpay' && (!config.razorpay.keyId || !config.razorpay.keySecret)) {
    throw new Error(
      'SECURITY: PAYMENTS_MODE=razorpay requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to be set.'
    );
  }
  if (config.jwtSecret === config.cookieSecret) {
    throw new Error('SECURITY: JWT_SECRET and COOKIE_SECRET must be different values.');
  }
  if (/localhost|127\.0\.0\.1/i.test(config.frontendUrl)) {
    throw new Error(
      'SECURITY: FRONTEND_URL must be the public web origin in production (it drives CORS and the request-origin allowlist).'
    );
  }
  if (config.paymentsMode === 'mock') {
    throw new Error('SECURITY: PAYMENTS_MODE=mock cannot be used in production; use PAYMENTS_MODE=razorpay.');
  }
  if (!process.env.COOKIE_SECRET) {
    // requireSecret already throws; kept explicit for readability.
    throw new Error('SECURITY: COOKIE_SECRET is required in production.');
  }
}

// A stable per-process identifier so error responses can be correlated with logs
// without leaking stack traces to clients.
export const processRunId = crypto.randomUUID();
