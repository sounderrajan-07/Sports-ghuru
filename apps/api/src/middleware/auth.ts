import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt.js';
import { prisma } from '../utils/prisma.js';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.cookies && req.cookies.sports_ghuru_token) {
    token = req.cookies.sports_ghuru_token;
  }

  if (!token) {
    return next();
  }

  const payload = verifyToken(token);
  if (payload) {
    req.user = payload;
  }
  next();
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

  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'SPORTS_ADMIN') {
    return next();
  }

  const academyId = req.params.academyId || req.params.id || req.body.academyId;
  if (!academyId) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_REQUEST', message: 'Academy ID is required' },
    });
  }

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

  if (academy.ownerId !== req.user.userId) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'You do not have ownership access to this academy',
      },
    });
  }

  next();
}

