import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';

export class AdminController {
  async getDashboardStats(req: Request, res: Response, next: NextFunction) {
    try {
      const [
        totalUsers,
        totalAcademies,
        approvedAcademies,
        pendingAcademies,
        totalTrials,
        completedTrials,
        enrolledTrials,
        totalTournaments,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.academy.count(),
        prisma.academy.count({ where: { verificationStatus: 'APPROVED' } }),
        prisma.academy.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
        prisma.trialRequest.count(),
        prisma.trialRequest.count({ where: { status: { in: ['COMPLETED', 'ENROLLED', 'NOT_ENROLLED'] } } }),
        prisma.trialRequest.count({ where: { status: 'ENROLLED' } }),
        prisma.tournament.count(),
      ]);

      // Calculate approximate MRR from active subscriptions
      const activeSubs = await prisma.academySubscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: true },
      });

      const mrr = activeSubs.reduce((acc, sub) => acc + (sub.plan?.priceInr || 0), 0);

      res.json({
        success: true,
        data: {
          totalUsers,
          totalAcademies,
          approvedAcademies,
          pendingAcademies,
          totalTrials,
          completedTrials,
          enrolledTrials,
          totalTournaments,
          mrr,
          trialConversionRate: completedTrials > 0 ? Math.round((enrolledTrials / completedTrials) * 100) : 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getPendingAcademies(req: Request, res: Response, next: NextFunction) {
    try {
      const academies = await prisma.academy.findMany({
        where: {
          verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUIRED', 'REJECTED'] },
        },
        include: {
          owner: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          locations: true,
        },
        orderBy: { updatedAt: 'desc' },
      });

      const formatted = academies.map((ac) => ({
        ...ac,
        sports: JSON.parse(ac.sportsJson || '[]'),
        ageGroups: JSON.parse(ac.ageGroupsJson || '[]'),
        facilities: JSON.parse(ac.facilitiesJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'APPROVED',
          verifiedAt: new Date(),
          rejectionReason: null,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user?.userId,
          action: 'ACADEMY_VERIFIED',
          resourceType: 'Academy',
          resourceId: id,
          detailsJson: JSON.stringify({ verifiedBy: req.user?.fullName }),
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Academy listing approved and published to public directory',
      });
    } catch (err) {
      next(err);
    }
  }

  async rejectAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!reason) {
        return res.status(400).json({ success: false, error: { code: 'REASON_REQUIRED', message: 'Rejection reason is required' } });
      }

      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'REJECTED',
          rejectionReason: reason,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user?.userId,
          action: 'ACADEMY_REJECTED',
          resourceType: 'Academy',
          resourceId: id,
          detailsJson: JSON.stringify({ reason }),
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Academy registration rejected with feedback provided',
      });
    } catch (err) {
      next(err);
    }
  }

  async requestAcademyChanges(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { instructions } = req.body;

      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'CHANGES_REQUIRED',
          rejectionReason: instructions,
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Changes requested from academy owner',
      });
    } catch (err) {
      next(err);
    }
  }

  async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        data: users,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const updated = await prisma.user.update({
        where: { id },
        data: { status },
        select: { id: true, fullName: true, status: true },
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
}

