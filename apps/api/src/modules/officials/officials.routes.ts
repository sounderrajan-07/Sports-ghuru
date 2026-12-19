import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { requireAuth, requireRoles, AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sport = req.query.sport as string | undefined;
    const city = req.query.city as string | undefined;
    const role = req.query.role as string | undefined;
    const verifiedOnly = req.query.verifiedOnly === 'true';

    const where: any = {};
    if (city && city !== 'ALL') where.city = { contains: city, mode: 'insensitive' };
    if (role && role !== 'ALL') where.primaryRole = role;
    if (verifiedOnly) where.isVerified = true;

    const list = await prisma.officialProfile.findMany({
      where,
      orderBy: [{ isVerified: 'desc' }, { experienceYears: 'desc' }, { fullName: 'asc' }],
    });

    const formatted = list
      .map((o) => ({
        ...o,
        sports: (() => {
          try {
            return JSON.parse(o.sportsJson || '[]');
          } catch {
            return [];
          }
        })(),
      }))
      .filter((o) => !sport || sport === 'ALL' || o.sports.includes(sport));

    res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const profile = await prisma.officialProfile.findUnique({ where: { userId: req.user!.userId } });
    if (!profile) {
      return res.json({ success: true, data: null });
    }
    res.json({
      success: true,
      data: {
        ...profile,
        sports: (() => {
          try {
            return JSON.parse(profile.sportsJson || '[]');
          } catch {
            return [];
          }
        })(),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/me', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true, phone: true } });
    const body = req.body || {};
    const sports = Array.isArray(body.sports) ? body.sports : ['Cricket'];

    const existing = await prisma.officialProfile.findUnique({ where: { userId } });
    const saved = existing
      ? await prisma.officialProfile.update({
          where: { userId },
          data: {
            fullName: body.fullName || existing.fullName,
            primaryRole: body.primaryRole || existing.primaryRole,
            sportsJson: JSON.stringify(sports),
            city: body.city || existing.city,
            certification: body.certification !== undefined ? body.certification : existing.certification,
            experienceYears:
              body.experienceYears !== undefined ? Number(body.experienceYears) : existing.experienceYears,
            contactPhone: body.contactPhone !== undefined ? body.contactPhone : existing.contactPhone,
            isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : existing.isAvailable,
            bio: body.bio !== undefined ? body.bio : existing.bio,
          },
        })
      : await prisma.officialProfile.create({
          data: {
            userId,
            fullName: body.fullName || user?.fullName || 'Sports Ghuru Official',
            primaryRole: body.primaryRole || 'UMPIRE',
            sportsJson: JSON.stringify(sports),
            city: body.city || 'Chennai',
            certification: body.certification || null,
            experienceYears: Number(body.experienceYears || 1),
            contactPhone: body.contactPhone || user?.phone || null,
            isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : true,
            bio: body.bio || null,
          },
        });

    res.status(existing ? 200 : 201).json({
      success: true,
      data: { ...saved, sports },
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/verify',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const isVerified = req.body?.isVerified !== false;
      const updated = await prisma.officialProfile.update({
        where: { id: req.params.id },
        data: { isVerified },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export const officialRoutes = router;
