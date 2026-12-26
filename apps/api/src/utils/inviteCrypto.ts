import crypto from 'crypto';
import { config } from '../config/index.js';

function getInviteKey(): Buffer {
  const secret =
    process.env.INVITE_ENCRYPTION_KEY ||
    config.jwtSecret ||
    'dev-sports-ghuru-invite-key-change-in-production';
  return crypto.createHash('sha256').update(secret).digest();
}

function getSigningSecret(): string {
  return (
    process.env.INVITE_TOKEN_SECRET ||
    process.env.INVITE_ENCRYPTION_KEY ||
    config.jwtSecret ||
    'dev-sports-ghuru-invite-signing-secret'
  );
}

/** Deterministic keyed HMAC-SHA256 hash for duplicate/rate-limit lookup without storing plaintext phone. */
export function hashInviteMobile(e164: string): string {
  return crypto.createHmac('sha256', getInviteKey()).update(e164.trim()).digest('hex');
}

/** AES-256-GCM encryption at rest for mobile number (visible only to inviting organiser + player). */
export function encryptInviteMobile(e164: string): string {
  const iv = crypto.randomBytes(12);
  const key = getInviteKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(e164, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptInviteMobile(blob: string): string {
  try {
    const [ivB64, tagB64, encB64] = String(blob || '').split('.');
    if (!ivB64 || !tagB64 || !encB64) return '';
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getInviteKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encB64, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

/** Creates a signed single-purpose invite token (nonce + HMAC signature — zero phone number inside). */
export function generateSignedInviteToken(): { rawToken: string; tokenHash: string } {
  const nonce = crypto.randomBytes(18).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`sg-invite:${nonce}`)
    .digest('base64url')
    .slice(0, 22);
  const rawToken = `${nonce}.${sig}`;
  return { rawToken, tokenHash: hashInviteToken(rawToken) };
}

export function verifySignedInviteTokenFormat(rawToken: string): boolean {
  const parts = String(rawToken || '').split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig || nonce.length < 16) return false;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`sg-invite:${nonce}`)
    .digest('base64url')
    .slice(0, 22);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}
