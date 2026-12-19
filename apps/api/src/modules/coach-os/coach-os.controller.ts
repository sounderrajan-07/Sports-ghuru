import { Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { recordAuditLog, createNotification } from '../../utils/audit.js';

async function getOrEnsureCoach(userId: string) {
  let coach = await prisma.coachProfile.findFirst({ where: { userId } });
  if (!coach) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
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
  }
  return coach;
}

export class CoachOsController {
  async getOverview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach profile not found' } });
      }
      const [acceptedAthletes, pendingInvitations, plansCount, assessmentsCount, bookings] = await Promise.all([
        prisma.coachAthleteLink.count({ where: { coachProfileId: coach.id, status: 'ACCEPTED' } }),
        prisma.coachAthleteLink.count({ where: { coachProfileId: coach.id, status: 'PENDING' } }),
        prisma.trainingPlan.count({ where: { coachProfileId: coach.id } }),
        prisma.coachAssessment.count({ where: { coachProfileId: coach.id } }),
        prisma.coachBooking.findMany({ where: { coachProfileId: coach.id } }),
      ]);

      const completedBookings = bookings.filter((b) => b.status === 'COMPLETED');
      const totalEarningsInr = completedBookings.reduce((acc, b) => acc + b.feeInr, 0);
      const upcomingBookings = bookings.filter((b) => ['REQUESTED', 'CONFIRMED'].includes(b.status)).length;

      res.json({
        success: true,
        data: {
          coachId: coach.id,
          acceptedAthletes,
          pendingInvitations,
          plansCount,
          assessmentsCount,
          upcomingBookings,
          totalEarningsInr,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  // --- ATHLETE LINKS & INVITATIONS ---
  async getAthleteLinks(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.json({ success: true, data: [] });

      const links = await prisma.coachAthleteLink.findMany({
        where: { coachProfileId: coach.id },
        orderBy: { updatedAt: 'desc' },
      });

      const athleteIds = links.map((l) => l.athleteProfileId);
      const athletes = await prisma.athleteProfile.findMany({
        where: { id: { in: athleteIds } },
        select: {
          id: true,
          displayName: true,
          shareSlug: true,
          athleteCode: true,
          city: true,
          playerRegion: true,
          jerseyNumber: true,
          isVerified: true,
          interestedSportsJson: true,
        },
      });
      const athleteMap = Object.fromEntries(athletes.map((a) => [a.id, a]));

      res.json({
        success: true,
        data: links.map((l) => ({ ...l, athlete: athleteMap[l.athleteProfileId] || null })),
      });
    } catch (err) {
      next(err);
    }
  }

  async inviteAthlete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach profile not found' } });
      }
      const { athleteCodeOrSlug, goalsSummary } = req.body;
      if (!athleteCodeOrSlug) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Athlete code or slug is required' } });
      }

      const athlete = await prisma.athleteProfile.findFirst({
        where: { OR: [{ athleteCode: athleteCodeOrSlug }, { shareSlug: athleteCodeOrSlug }, { id: athleteCodeOrSlug }] },
      });
      if (!athlete) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Athlete not found' } });
      }

      const existing = await prisma.coachAthleteLink.findFirst({
        where: { coachProfileId: coach.id, athleteProfileId: athlete.id, status: { in: ['PENDING', 'ACCEPTED'] } },
      });
      if (existing) {
        return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'Invitation or active link already exists' } });
      }

      const link = await prisma.coachAthleteLink.create({
        data: {
          coachProfileId: coach.id,
          athleteProfileId: athlete.id,
          status: 'PENDING',
          goalsSummary: goalsSummary || null,
        },
      });

      if (athlete.userId) {
        await createNotification({
          userId: athlete.userId,
          type: 'BOOKING',
          title: `Coach Invitation from ${coach.fullName}`,
          message: `${coach.fullName} (${coach.sport}) invited you to connect on Coach OS.`,
          linkUrl: '/athletes/me',
        });
      }

      res.status(201).json({ success: true, data: link });
    } catch (err) {
      next(err);
    }
  }

  async getMyAthleteInvitations(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const athlete = await prisma.athleteProfile.findFirst({ where: { userId: req.user!.userId } });
      if (!athlete) return res.json({ success: true, data: [] });

      const links = await prisma.coachAthleteLink.findMany({
        where: { athleteProfileId: athlete.id },
        orderBy: { createdAt: 'desc' },
      });
      const coaches = await prisma.coachProfile.findMany({
        where: { id: { in: links.map((l) => l.coachProfileId) } },
        select: { id: true, fullName: true, sport: true, specialisation: true, city: true, isVerified: true },
      });
      const coachMap = Object.fromEntries(coaches.map((c) => [c.id, c]));

      res.json({
        success: true,
        data: links.map((l) => ({ ...l, coach: coachMap[l.coachProfileId] || null })),
      });
    } catch (err) {
      next(err);
    }
  }

  async respondToInvitation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body; // ACCEPTED | REJECTED | ENDED
      if (!['ACCEPTED', 'REJECTED', 'ENDED'].includes(status)) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Invalid status' } });
      }

      const link = await prisma.coachAthleteLink.findUnique({ where: { id } });
      if (!link) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Link not found' } });
      }

      const athlete = await prisma.athleteProfile.findUnique({ where: { id: link.athleteProfileId } });
      const coach = await prisma.coachProfile.findUnique({ where: { id: link.coachProfileId } });
      const isAthleteOwner = athlete?.userId === req.user!.userId;
      const isCoachOwner = coach?.userId === req.user!.userId;

      if (!isAthleteOwner && !isCoachOwner && req.user!.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not authorized' } });
      }
      if (status === 'ACCEPTED' && !isAthleteOwner && req.user!.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the athlete/guardian can accept an invitation' } });
      }

      const updated = await prisma.coachAthleteLink.update({
        where: { id },
        data: { status, endedAt: status === 'ENDED' ? new Date() : null },
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: `COACH_LINK_${status}`,
        resourceType: 'CoachAthleteLink',
        resourceId: id,
      });

      if (coach?.userId && coach.userId !== req.user!.userId) {
        await createNotification({
          userId: coach.userId,
          type: 'BOOKING',
          title: `Athlete ${status} Coaching Invite`,
          message: `${athlete?.displayName || 'An athlete'} responded (${status}) to your mentorship invitation.`,
          linkUrl: '/coach-portal',
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  // --- TRAINING PLANS & ASSIGNMENTS ---
  async getTrainingPlans(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.json({ success: true, data: [] });

      const plans = await prisma.trainingPlan.findMany({
        where: { coachProfileId: coach.id },
        orderBy: { updatedAt: 'desc' },
      });
      res.json({
        success: true,
        data: plans.map((p) => ({
          ...p,
          drills: (() => {
            try { return JSON.parse(p.drillsJson || '[]'); } catch { return []; }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async createTrainingPlan(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });

      const { title, sport, objective, level, durationWeeks, drills, isTemplate } = req.body;
      if (!title || !sport || !objective) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Title, sport and objective required' } });
      }

      const plan = await prisma.trainingPlan.create({
        data: {
          coachProfileId: coach.id,
          title,
          sport,
          objective,
          level: level || 'Intermediate',
          durationWeeks: Number(durationWeeks) || 4,
          drillsJson: JSON.stringify(Array.isArray(drills) ? drills : []),
          isTemplate: Boolean(isTemplate),
        },
      });
      res.status(201).json({ success: true, data: { ...plan, drills: Array.isArray(drills) ? drills : [] } });
    } catch (err) {
      next(err);
    }
  }

  async assignTrainingPlan(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });

      const { id } = req.params;
      const { athleteProfileId, dueDate } = req.body;

      // The plan must belong to the calling coach; otherwise any coach could
      // assign (and later read) another coach's plan by guessing its id.
      const plan = await prisma.trainingPlan.findFirst({
        where: { id, coachProfileId: coach.id },
        select: { id: true },
      });
      if (!plan) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Training plan not found' } });
      }

      // Require accepted relationship
      const link = await prisma.coachAthleteLink.findFirst({
        where: { coachProfileId: coach.id, athleteProfileId, status: 'ACCEPTED' },
      });
      if (!link) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Athlete must accept your coach invitation before assigning plans' },
        });
      }

      const assignment = await prisma.trainingPlanAssignment.create({
        data: {
          trainingPlanId: id,
          athleteProfileId,
          coachProfileId: coach.id,
          status: 'ASSIGNED',
          dueDate: dueDate || null,
        },
      });

      const athleteRec = await prisma.athleteProfile.findUnique({ where: { id: athleteProfileId } });
      if (athleteRec?.userId) {
        await createNotification({
          userId: athleteRec.userId,
          type: 'BOOKING',
          title: `New Training Plan Assigned`,
          message: `${coach.fullName} assigned you a ${coach.sport} training plan.`,
          linkUrl: '/athletes/me',
        });
      }

      res.status(201).json({ success: true, data: assignment });
    } catch (err) {
      next(err);
    }
  }

  async getAssignments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await prisma.coachProfile.findFirst({ where: { userId: req.user!.userId } });
      const athlete = await prisma.athleteProfile.findFirst({ where: { userId: req.user!.userId } });

      const where: any = coach
        ? { coachProfileId: coach.id }
        : athlete
        ? { athleteProfileId: athlete.id }
        : { id: '__none__' };

      const assignments = await prisma.trainingPlanAssignment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: assignments });
    } catch (err) {
      next(err);
    }
  }

  async updateAssignmentStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, completionNotes } = req.body;
      const allowed = ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'REVIEWED'];
      if (!allowed.includes(status)) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid status' } });
      }

      // Ownership check: only the assigned athlete/guardian, the owning coach, or
      // a platform admin may change the assignment.
      const assignment = await prisma.trainingPlanAssignment.findUnique({ where: { id } });
      if (!assignment) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Assignment not found' } });
      }

      const coach = await prisma.coachProfile.findFirst({
        where: { userId: req.user!.userId },
        select: { id: true },
      });
      const athlete = await prisma.athleteProfile.findFirst({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      const isOwningCoach = Boolean(coach && assignment.coachProfileId === coach.id);
      const isOwningAthlete = Boolean(athlete && assignment.athleteProfileId === athlete.id);
      const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(req.user!.role);
      if (!isOwningCoach && !isOwningAthlete && !isAdmin) {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not authorized' } });
      }

      const updated = await prisma.trainingPlanAssignment.update({
        where: { id },
        data: {
          status,
          completionNotes: completionNotes ?? undefined,
          completedAt: status === 'COMPLETED' ? new Date() : undefined,
        },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  // --- ASSESSMENTS ---
  async getAssessments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.json({ success: true, data: [] });

      const assessments = await prisma.coachAssessment.findMany({
        where: { coachProfileId: coach.id },
        orderBy: { createdAt: 'desc' },
      });
      res.json({
        success: true,
        data: assessments.map((a) => ({
          ...a,
          metrics: (() => {
            try { return JSON.parse(a.metricsJson || '[]'); } catch { return []; }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async createAssessment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });

      const { athleteProfileId, sport, assessmentTitle, metrics, observations, assessedAt } = req.body;
      if (!athleteProfileId || !sport || !assessmentTitle) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'athleteProfileId, sport and title required' } });
      }

      const link = await prisma.coachAthleteLink.findFirst({
        where: { coachProfileId: coach.id, athleteProfileId, status: 'ACCEPTED' },
      });
      if (!link) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Athlete must accept your coach invitation before recording assessments' },
        });
      }

      const created = await prisma.coachAssessment.create({
        data: {
          coachProfileId: coach.id,
          athleteProfileId,
          sport,
          assessmentTitle,
          metricsJson: JSON.stringify(Array.isArray(metrics) ? metrics : []),
          observations: observations || null,
          assessedAt: assessedAt || new Date().toISOString().slice(0, 10),
        },
      });
      res.status(201).json({ success: true, data: { ...created, metrics: Array.isArray(metrics) ? metrics : [] } });
    } catch (err) {
      next(err);
    }
  }

  // --- BOOKINGS & SESSIONS ---
  async getBookings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.json({ success: true, data: [] });

      const bookings = await prisma.coachBooking.findMany({
        where: { coachProfileId: coach.id },
        orderBy: { sessionDate: 'asc' },
      });
      res.json({ success: true, data: bookings });
    } catch (err) {
      next(err);
    }
  }

  async createBooking(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      if (!coach) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });

      const { clientName, clientPhone, sessionDate, sessionTime, mode, feeInr, notes } = req.body;
      if (!clientName || !sessionDate || !sessionTime) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'clientName, sessionDate and sessionTime required' } });
      }

      const booking = await prisma.coachBooking.create({
        data: {
          coachProfileId: coach.id,
          clientName,
          clientPhone: clientPhone || '',
          sessionDate,
          sessionTime,
          mode: mode || '1-on-1 Personal',
          feeInr: Number(feeInr) || coach.hourlyRateInr,
          status: 'CONFIRMED',
          notes: notes || null,
        },
      });
      res.status(201).json({ success: true, data: booking });
    } catch (err) {
      next(err);
    }
  }

  async updateBookingStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const coach = await getOrEnsureCoach(req.user!.userId);
      const existing = await prisma.coachBooking.findUnique({ where: { id: req.params.id } });
      if (!existing || !coach || existing.coachProfileId !== coach.id) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
      }
      const updated = await prisma.coachBooking.update({
        where: { id: req.params.id },
        data: { status: req.body.status },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
}
