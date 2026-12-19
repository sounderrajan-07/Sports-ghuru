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
const isVercel = process.env.VERCEL === '1';

function requireSecret(name: string, envValue: string | undefined, devFallback: string): string {
  const value = envValue?.trim();

  if (isProduction) {
    if (isVercel) {
      const isWeak =
        !value ||
        value.length < 32 ||
        /(change[-_ ]?me|replace[-_ ]?with|placeholder|example|super[-_ ]?secret|password|sports-ghuru|secret)/i.test(value);
      if (isWeak) {
        console.warn(`[CONFIG] ${name} is missing or dev-default on Vercel; using fallback secret for testing.`);
        return devFallback;
      }
      return value;
    }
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

const normalizeOrigin = (url: string) => url.trim().replace(/\/$/, '');
const toHttpsOrigin = (host?: string) => (host ? `https://${host.replace(/^https?:\/\//i, '').replace(/\/$/, '')}` : '');

const vercelProdOrigin = toHttpsOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
const vercelUrlOrigin = toHttpsOrigin(process.env.VERCEL_URL);
const vercelBranchOrigin = toHttpsOrigin(process.env.VERCEL_BRANCH_URL);

const explicitFrontend = normalizeOrigin(process.env.FRONTEND_URL || '');
const frontendUrl =
  explicitFrontend && !/localhost|127\.0\.0\.1/i.test(explicitFrontend)
    ? explicitFrontend
    : normalizeOrigin(vercelProdOrigin || vercelUrlOrigin || explicitFrontend || 'http://localhost:5173');

// Comma separated allowlist, e.g. "https://sportsghuru.in,https://www.sportsghuru.in".
// Always includes the primary FRONTEND_URL, active Vercel deployment origins,
// and the local Vite origin in dev.
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => normalizeOrigin(o))
  .filter(Boolean);

const corsOrigins = [...new Set([
  frontendUrl,
  vercelProdOrigin,
  vercelUrlOrigin,
  vercelBranchOrigin,
  ...configuredOrigins,
  ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
].filter(Boolean))];

// Payments default to 'mock' outside production, or on Vercel testing when
// Razorpay keys are not configured yet.
const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const paymentsMode = (
  process.env.PAYMENTS_MODE ||
  (isProduction && (!isVercel || hasRazorpayKeys) ? 'razorpay' : 'mock')
).toLowerCase() as 'mock' | 'razorpay';

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  isProduction,
  isTest,
  frontendUrl,
  corsOrigins,
  // Behind a load balancer/CDN (including Vercel edge routing) we must trust
  // one proxy hop so req.ip uses the client address rather than the proxy IP.
  trustProxy: process.env.TRUST_PROXY === 'true' || process.env.VERCEL === '1' ? 1 : false,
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

// Startup sanity check: strict in non-Vercel production; test-friendly on Vercel
// when Razorpay or optional secrets are omitted for preview/testing.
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
    if (isVercel) {
      console.warn('[CONFIG] Running on Vercel with PAYMENTS_MODE=mock (testing mode).');
    } else {
      throw new Error('SECURITY: PAYMENTS_MODE=mock cannot be used in production; use PAYMENTS_MODE=razorpay.');
    }
  }
}

// A stable per-process identifier so error responses can be correlated with logs
// without leaking stack traces to clients.
export const processRunId = crypto.randomUUID();
