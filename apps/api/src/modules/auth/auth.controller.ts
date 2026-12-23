import { Request, Response, NextFunction, CookieOptions } from 'express';
import { AuthService } from './auth.service.js';
import { registerSchema, loginSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest, invalidateAuthCache } from '../../middleware/auth.js';
import { config } from '../../config/index.js';
import { prisma } from '../../utils/prisma.js';
import { getSettingGroup } from '../settings/settings.service.js';

const authService = new AuthService();

const SESSION_MS = 24 * 60 * 60 * 1000; // 1 day, matches JWT_EXPIRES_IN default

function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MS,
  };
}

function clearSessionCookie(res: Response) {
  // Attributes must match the ones used when setting the cookie, otherwise
  // browsers keep the old value instead of removing it.
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

function noStore(res: Response) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Pragma', 'no-cache');
}

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const flags = await getSettingGroup('featureFlags');
      if (flags.registrations === false) {
        return res.status(503).json({
          success: false,
          error: { code: 'FEATURE_DISABLED', message: 'New user registrations are currently paused by the administrator.' },
        });
      }
      const validated = registerSchema.parse(req.body);
      const result = await authService.register(validated);

      noStore(res);
      res.cookie(config.cookieName, result.token, sessionCookieOptions());

      res.status(201).json({
        success: true,
        data: result,
        message: 'Account registered successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = loginSchema.parse(req.body);
      const result = await authService.login(validated);

      await prisma.user.update({
        where: { id: result.user.id },
        data: { lastLoginAt: new Date() },
      }).catch(() => {});

      noStore(res);
      res.cookie(config.cookieName, result.token, sessionCookieOptions());

      res.json({
        success: true,
        data: result,
        message: 'Logged in successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async adminLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = loginSchema.parse(req.body);
      const result = await authService.login(validated);

      if (!['SUPER_ADMIN', 'SPORTS_ADMIN', 'EDITOR', 'MODERATOR', 'VIEWER'].includes(result.user.role)) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Access Denied: Administrative credentials required. Unauthorized login attempts are audited.',
          },
        });
      }

      await prisma.user.update({
        where: { id: result.user.id },
        data: { lastLoginAt: new Date() },
      }).catch(() => {});

      noStore(res);
      res.cookie(config.cookieName, result.token, sessionCookieOptions());

      res.json({
        success: true,
        data: result,
        message: 'Administrator authenticated successfully with high-privacy clearance',
      });
    } catch (err) {
      next(err);
    }
  }

  async logout(req: AuthenticatedRequest, res: Response) {
    // Drop the cached account state so the session cannot be reused from the
    // short-lived cache by another request in this process.
    if (req.user?.userId) invalidateAuthCache(req.user.userId);
    clearSessionCookie(res);
    noStore(res);
    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  }

  async me(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Not logged in' },
        });
      }

      const user = await authService.getCurrentUser(req.user.userId);
      if (!user) {
        clearSessionCookie(res);
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Not logged in' },
        });
      }

      noStore(res);
      res.json({
        success: true,
        data: user,
      });
    } catch (err) {
      next(err);
    }
  }
}
