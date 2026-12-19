import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';

export class CoachesController {
  async getCoaches(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const locality = req.query.locality as string | undefined;
      const search = req.query.search as string | undefined;

      const where: any = { isVerified: true };
      if (sport) where.sport = sport;
      if (locality) where.locality = locality;
      if (search) {
        where.OR = [
          { fullName: { contains: search } },
          { specialisation: { contains: search } },
          { bio: { contains: search } },
        ];
      }

      const coaches = await prisma.coachProfile.findMany({
        where,
        orderBy: { rating: 'desc' },
      });

      const formatted = coaches.map((c) => ({
        ...c,
        qualifications: JSON.parse(c.qualificationsJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCoachById(req: Request, res: Response, next: NextFunction) {
    try {
      const coach = await prisma.coachProfile.findUnique({
        where: { id: req.params.id },
      });

      if (!coach) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });
      }

      res.json({
        success: true,
        data: {
          ...coach,
          qualifications: JSON.parse(coach.qualificationsJson || '[]'),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getMyCoachProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      let coach = await prisma.coachProfile.findFirst({ where: { userId } });

      if (!coach && user) {
        coach = await prisma.coachProfile.create({
          data: {
            userId,
            fullName: user.fullName,
            sport: 'Cricket',
            specialisation: 'Head Coach',
            experienceYears: 3,
            qualificationsJson: JSON.stringify(['Certified Sports Coach']),
            city: 'Chennai',
            locality: 'Chennai Central',
            contactPhone: user.phone,
            contactEmail: user.email,
            bio: `${user.fullName} — Sports Ghuru Coach`,
            hourlyRateInr: 600,
            isVerified: false,
          },
        });
      }

      const mentoredAthletes = coach
        ? await prisma.athleteProfile.findMany({
            where: { coachName: { contains: coach.fullName, mode: 'insensitive' }, isMinor: false },
            select: {
              id: true,
              displayName: true,
              shareSlug: true,
              athleteCode: true,
              city: true,
              playerRegion: true,
              jerseyNumber: true,
              isVerified: true,
            },
            take: 20,
          })
        : [];

      res.json({
        success: true,
        data: {
          coach: coach
            ? {
                ...coach,
                qualifications: (() => {
                  try {
                    return JSON.parse(coach.qualificationsJson || '[]');
                  } catch {
                    return [];
                  }
                })(),
              }
            : null,
          mentoredAthletes,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async upsertMyCoachProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const existing = await prisma.coachProfile.findFirst({ where: { userId } });
      const {
        fullName,
        sport,
        specialisation,
        experienceYears,
        qualifications,
        city,
        locality,
        contactPhone,
        contactEmail,
        bio,
        hourlyRateInr,
        photoUrl,
      } = req.body;

      const qualificationsJson = Array.isArray(qualifications)
        ? JSON.stringify(qualifications)
        : existing?.qualificationsJson || '[]';

      const payload = {
        fullName: fullName ?? existing?.fullName ?? req.user!.email,
        sport: sport ?? existing?.sport ?? 'Cricket',
        specialisation: specialisation ?? existing?.specialisation ?? 'Head Coach',
        experienceYears: experienceYears !== undefined ? Number(experienceYears) : existing?.experienceYears ?? 3,
        qualificationsJson,
        city: city ?? existing?.city ?? 'Chennai',
        locality: locality ?? existing?.locality ?? 'Chennai Central',
        contactPhone: contactPhone ?? existing?.contactPhone ?? '',
        contactEmail: contactEmail ?? existing?.contactEmail ?? req.user!.email,
        bio: bio ?? existing?.bio ?? '',
        hourlyRateInr: hourlyRateInr !== undefined ? Number(hourlyRateInr) : existing?.hourlyRateInr ?? 500,
        photoUrl: photoUrl !== undefined ? photoUrl : existing?.photoUrl ?? null,
      };

      const saved = existing
        ? await prisma.coachProfile.update({ where: { id: existing.id }, data: payload })
        : await prisma.coachProfile.create({ data: { userId, ...payload, isVerified: false } });

      res.json({
        success: true,
        data: {
          ...saved,
          qualifications: JSON.parse(saved.qualificationsJson || '[]'),
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

