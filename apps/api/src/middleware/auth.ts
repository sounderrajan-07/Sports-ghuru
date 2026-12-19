import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt.js';
import { prisma } from '../utils/prisma.js';
import { config } from '../config/index.js';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

/**
 * Small positive cache so that the DB-backed account check below does not add a
 * query to every single authenticated request. 15s is short enough that a
 * suspension or role change takes effect almost immediately.
 */
type AccountState = { role: string; status: string; expiresAt: number };
const accountCache = new Map<string, AccountState>();
const ACCOUNT_CACHE_TTL_MS = 15_000;

export function invalidateAuthCache(userId?: string) {
  if (userId) accountCache.delete(userId);
  else accountCache.clear();
}

async function loadAccountState(userId: string): Promise<AccountState | null> {
  const cached = accountCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true },
  });
  if (!user) {
    accountCache.delete(userId);
    return null;
  }
  const state = { role: user.role, status: user.status, expiresAt: Date.now() + ACCOUNT_CACHE_TTL_MS };
  accountCache.set(userId, state);
  return state;
}

function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim() || undefined;
  }
  if (req.cookies && req.cookies[config.cookieName]) {
    return req.cookies[config.cookieName];
  }
  return undefined;
}

/**
 * Identifies the caller. Tokens are verified cryptographically *and* checked
 * against the live account record, so suspended users lose access immediately
 * instead of retaining it until their 7-day token expires.
 */
export async function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();

  const payload = verifyToken(token);
  if (!payload) return next();

  try {
    const state = await loadAccountState(payload.userId);
    if (!state || state.status !== 'ACTIVE') {
      // Suspended/deleted accounts: treat as anonymous so guarded routes 401.
      return next();
    }

    // Role is taken from the database, not from the (possibly stale) token.
    req.user = { ...payload, role: state.role };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  }
  next();
}

export function requireRoles(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    if (!allowedRoles.includes(req.user.role) && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this resource',
        },
      });
    }

    next();
  };
}

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);
const ACADEMY_STAFF_ROLES = new Set(['OWNER', 'BRANCH_MANAGER', 'STAFF', 'COACH']);

/**
 * Allows the academy owner, active academy staff (via OrganisationMembership),
 * or a platform admin. Previously this only checked ownership despite its name,
 * which locked out legitimate staff and gave no audit of the distinction.
 */
export async function requireAcademyOwnerOrStaff(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  }

  if (ADMIN_ROLES.has(req.user.role)) {
    return next();
  }

  const academyId = req.params.academyId || req.params.id || req.body?.academyId;
  if (!academyId || typeof academyId !== 'string') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_REQUEST', message: 'Academy ID is required' },
    });
  }

  try {
    const academy = await prisma.academy.findUnique({
      where: { id: academyId },
      select: { ownerId: true },
    });

    if (!academy) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Academy not found' },
      });
    }

    if (academy.ownerId === req.user.userId) {
      return next();
    }

    const membership = await prisma.organisationMembership.findFirst({
      where: {
        userId: req.user.userId,
        organisationType: 'ACADEMY',
        organisationId: academyId,
        status: 'ACTIVE',
      },
      select: { role: true },
    });

    if (membership && ACADEMY_STAFF_ROLES.has(membership.role)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'You do not have ownership or staff access to this academy',
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Attaches `req.user` if a valid Bearer or cookie JWT is present, without
 * blocking unauthenticated requests.
 */
export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    } else if (req.cookies?.[config.cookieName]) {
      token = req.cookies[config.cookieName];
    }
    if (token) {
      const payload = verifyToken(token);
      if (payload?.userId) {
        const account = await loadAccountState(payload.userId);
        if (account && account.status === 'ACTIVE') {
          req.user = { ...payload, role: account.role };
        }
      }
    }
  } catch {
    // Ignore invalid/expired optional tokens on public endpoints
  }
  next();
}
