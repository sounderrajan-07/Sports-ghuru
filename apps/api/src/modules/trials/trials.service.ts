import { prisma } from '../../utils/prisma.js';
import { createNotification } from '../../utils/audit.js';
import { TrialRequestInput, TrialStatusUpdateInput, TrialEnrolmentInput } from '@sports-ghuru/shared';

export class TrialsService {
  async createTrialRequest(userId: string | undefined, input: TrialRequestInput) {
    // Validate academy is approved and has free trial
    const academy = await prisma.academy.findUnique({
      where: { id: input.academyId },
      select: { id: true, ownerId: true, name: true, verificationStatus: true, hasFreeTrial: true },
    });

    if (!academy) {
      const error: any = new Error('Academy not found');
      error.statusCode = 404;
      throw error;
    }

    if (academy.verificationStatus !== 'APPROVED') {
      const error: any = new Error('This academy is not currently accepting public bookings');
      error.statusCode = 400;
      throw error;
    }

    // Check duplicate recent request
    const existing = await prisma.trialRequest.findFirst({
      where: {
        academyId: input.academyId,
        guardianPhone: input.guardianPhone,
        sport: input.sport,
        status: { in: ['PENDING', 'CONTACTED', 'CONFIRMED'] },
      },
    });

    if (existing) {
      const error: any = new Error('You already have an active trial request for this sport with this academy');
      error.statusCode = 409;
      throw error;
    }

    const trial = await prisma.trialRequest.create({
      data: {
        academyId: input.academyId,
        userId: userId || null,
        guardianName: input.guardianName,
        guardianPhone: input.guardianPhone,
        guardianEmail: input.guardianEmail,
        participantName: input.participantName,
        participantAge: input.participantAge,
        sport: input.sport,
        preferredDate: input.preferredDate,
        preferredTimeSlot: input.preferredTimeSlot,
        message: input.message,
        status: 'PENDING',
      },
    });

    await prisma.trialAudit.create({
      data: {
        trialRequestId: trial.id,
        fromStatus: 'NONE',
        toStatus: 'PENDING',
        changedByUserId: userId || null,
        notes: 'Initial trial request submitted by guardian',
      },
    });

    if (academy.ownerId) {
      await createNotification({
        userId: academy.ownerId,
        type: 'BOOKING',
        title: `New Free Trial Request — ${trial.sport}`,
        message: `${trial.participantName} requested a ${trial.sport} trial slot (${trial.preferredDate}).`,
        linkUrl: '/academy-portal',
      });
    }

    return trial;
  }

  async getAcademyTrials(academyId: string, filters: { status?: string; sport?: string; search?: string }) {
    const where: any = { academyId };

    if (filters.status && filters.status !== 'ALL') {
      where.status = filters.status;
    }

    if (filters.sport) {
      where.sport = filters.sport;
    }

    if (filters.search) {
      where.OR = [
        { guardianName: { contains: filters.search } },
        { participantName: { contains: filters.search } },
        { guardianPhone: { contains: filters.search } },
      ];
    }

    const trials = await prisma.trialRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        audits: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    return trials;
  }

  async getUserTrials(userId: string) {
    const trials = await prisma.trialRequest.findMany({
      where: { userId },
      include: {
        academy: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            primaryPhone: true,
            locations: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return trials;
  }

  private async assertCanManageTrialAcademy(academyId: string, actorUserId: string, actorRole: string) {
    if (actorRole === 'SUPER_ADMIN' || actorRole === 'SPORTS_ADMIN') return;
    const academy = await prisma.academy.findUnique({
      where: { id: academyId },
      select: { ownerId: true },
    });
    if (academy?.ownerId === actorUserId) return;

    const membership = await prisma.organisationMembership.findFirst({
      where: {
        userId: actorUserId,
        organisationType: 'ACADEMY',
        organisationId: academyId,
        status: 'ACTIVE',
      },
      select: { role: true },
    });
    const allowedStaff = new Set(['OWNER', 'BRANCH_MANAGER', 'STAFF', 'COACH']);
    if (membership && allowedStaff.has(membership.role)) return;

    const error: any = new Error('You do not have permission to manage trials for this academy');
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  async updateTrialStatus(
    trialId: string,
    updatedByUserId: string,
    actorRole: string,
    input: TrialStatusUpdateInput
  ) {
    const trial = await prisma.trialRequest.findUnique({
      where: { id: trialId },
    });

    if (!trial) {
      const error: any = new Error('Trial request not found');
      error.statusCode = 404;
      throw error;
    }

    await this.assertCanManageTrialAcademy(trial.academyId, updatedByUserId, actorRole);

    const updated = await prisma.trialRequest.update({
      where: { id: trialId },
      data: {
        status: input.status,
        confirmedDate: input.confirmedDate || trial.confirmedDate,
        confirmedTimeSlot: input.confirmedTimeSlot || trial.confirmedTimeSlot,
        internalNotes: input.notes ? `${trial.internalNotes ? trial.internalNotes + '\n' : ''}${input.notes}` : trial.internalNotes,
        cancellationReason: input.cancellationReason || trial.cancellationReason,
      },
    });

    await prisma.trialAudit.create({
      data: {
        trialRequestId: trial.id,
        fromStatus: trial.status,
        toStatus: input.status,
        changedByUserId: updatedByUserId,
        notes: input.notes || `Status changed to ${input.status}`,
      },
    });

    if (updated.userId) {
      await createNotification({
        userId: updated.userId,
        type: 'BOOKING',
        title: `Academy Trial ${input.status}`,
        message: `Your ${updated.sport} trial for ${updated.participantName} is now ${input.status}.`,
        linkUrl: '/academies',
      });
    }

    return updated;
  }

  async recordEnrolment(
    trialId: string,
    updatedByUserId: string,
    actorRole: string,
    input: TrialEnrolmentInput
  ) {
    const trial = await prisma.trialRequest.findUnique({
      where: { id: trialId },
    });

    if (!trial) {
      const error: any = new Error('Trial request not found');
      error.statusCode = 404;
      throw error;
    }

    await this.assertCanManageTrialAcademy(trial.academyId, updatedByUserId, actorRole);

    const updated = await prisma.trialRequest.update({
      where: { id: trialId },
      data: {
        status: input.enrolmentOutcome,
        enrolmentOutcome: input.enrolmentOutcome,
        enrolledBatch: input.enrolledBatch,
        enrolledDate: input.enrolledDate || new Date().toISOString(),
        internalNotes: input.feedbackNotes
          ? `${trial.internalNotes ? trial.internalNotes + '\n' : ''}Enrolment update: ${input.feedbackNotes}`
          : trial.internalNotes,
      },
    });

    await prisma.trialAudit.create({
      data: {
        trialRequestId: trial.id,
        fromStatus: trial.status,
        toStatus: input.enrolmentOutcome,
        changedByUserId: updatedByUserId,
        notes: `Recorded enrolment outcome: ${input.enrolmentOutcome}. Batch: ${input.enrolledBatch || 'General'}`,
      },
    });

    if (updated.userId) {
      await createNotification({
        userId: updated.userId,
        type: 'ADMISSION',
        title: input.enrolmentOutcome === 'ENROLLED' ? 'Academy Admission Confirmed!' : 'Trial Outcome Recorded',
        message:
          input.enrolmentOutcome === 'ENROLLED'
            ? `${updated.participantName} has been admitted to ${input.enrolledBatch || 'Main Batch'}.`
            : `Academy recorded feedback for ${updated.participantName}'s trial session.`,
        linkUrl: '/athletes/me',
      });
    }

    return updated;
  }

  async getAcademyStats(academyId: string) {
    const [total, pending, confirmed, completed, enrolled] = await Promise.all([
      prisma.trialRequest.count({ where: { academyId } }),
      prisma.trialRequest.count({ where: { academyId, status: 'PENDING' } }),
      prisma.trialRequest.count({ where: { academyId, status: 'CONFIRMED' } }),
      prisma.trialRequest.count({ where: { academyId, status: { in: ['COMPLETED', 'ENROLLED', 'NOT_ENROLLED'] } } }),
      prisma.trialRequest.count({ where: { academyId, status: 'ENROLLED' } }),
    ]);

    const conversionRate = completed > 0 ? Math.round((enrolled / completed) * 100) : 0;

    return {
      total,
      pending,
      confirmed,
      completed,
      enrolled,
      conversionRate,
    };
  }
}

