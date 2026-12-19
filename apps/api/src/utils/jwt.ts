import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config/index.js';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  fullName: string;
  /** Token identifier (present on new tokens; used for audit trails/correlation). */
  jti?: string;
  iat?: number;
  exp?: number;
}

const ALGORITHM = 'HS256' as const;

export function signToken(payload: Omit<TokenPayload, 'jti' | 'iat' | 'exp'>, expiresIn?: string): string {
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: (expiresIn || config.sessionExpiresIn) as jwt.SignOptions['expiresIn'],
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    jwtid: crypto.randomUUID(),
  });
}

/**
 * Verifies signature, algorithm, issuer, audience and expiry.
 * Algorithm is pinned: accepting `none` or asymmetric algorithms here would let
 * an attacker forge tokens, so we never let the token choose.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: [ALGORITHM],
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
      complete: false,
    });
    if (typeof decoded === 'string') return null;
    const payload = decoded as TokenPayload;
    if (!payload.userId || !payload.role) return null;
    return payload;
  } catch {
    return null;
  }
}
