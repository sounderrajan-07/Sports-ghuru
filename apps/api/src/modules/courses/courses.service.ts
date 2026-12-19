import { CourseCreateInput, CourseProgressInput } from '@sports-ghuru/shared';
import { prisma } from '../../utils/prisma.js';
import { createNotification } from '../../utils/audit.js';

export class CoursesService {
  private async enrichCourses(courses: any[]) {
    if (courses.length === 0) return [];
    const academyIds = Array.from(new Set(courses.map((c) => c.academyId).filter(Boolean) as string[]));
    const coachIds = Array.from(new Set(courses.map((c) => c.coachProfileId).filter(Boolean) as string[]));

    const [academies, coaches] = await Promise.all([
      academyIds.length > 0
        ? prisma.academy.findMany({
            where: { id: { in: academyIds } },
            select: { id: true, name: true, slug: true, verificationStatus: true },
          })
        : Promise.resolve([]),
      coachIds.length > 0
        ? prisma.coachProfile.findMany({
            where: { id: { in: coachIds } },
            select: { id: true, fullName: true, city: true, isVerified: true },
          })
        : Promise.resolve([]),
    ]);

    const academyMap = new Map(academies.map((a) => [a.id, a]));
    const coachMap = new Map(coaches.map((c) => [c.id, c]));

    return courses.map((c) => {
      const enrolledCount = c._count?.enrolments ?? (Array.isArray(c.enrolments) ? c.enrolments.length : 0);
      let curriculum: string[] = [];
      try {
        curriculum = JSON.parse(c.curriculumJson || '[]');
      } catch {
        curriculum = [];
      }
      return {
        ...c,
        curriculum,
        academy: c.academyId ? academyMap.get(c.academyId) || null : null,
        coach: c.coachProfileId ? coachMap.get(c.coachProfileId) || null : null,
        enrolledCount,
        seatsLeft: Math.max(0, (c.maxSeats || 20) - enrolledCount),
      };
    });
  }

  async listPublicCourses(filters: {
    sport?: string;
    level?: string;
    academyId?: string;
    coachProfileId?: string;
    search?: string;
  }) {
    const where: any = { status: 'PUBLISHED' };
    if (filters.sport && filters.sport !== 'ALL') where.sport = filters.sport;
    if (filters.level && filters.level !== 'ALL') where.level = filters.level;
    if (filters.academyId) where.academyId = filters.academyId;
    if (filters.coachProfileId) where.coachProfileId = filters.coachProfileId;
    if (filters.search?.trim()) {
      where.OR = [
        { title: { contains: filters.search.trim(), mode: 'insensitive' } },
        { description: { contains: filters.search.trim(), mode: 'insensitive' } },
        { sport: { contains: filters.search.trim(), mode: 'insensitive' } },
      ];
    }

    const rows = await prisma.trainingCourse.findMany({
      where,
      include: { _count: { select: { enrolments: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return this.enrichCourses(rows);
  }

  async getCourseById(courseId: string, viewerUserId?: string) {
    const row = await prisma.trainingCourse.findUnique({
      where: { id: courseId },
      include: { _count: { select: { enrolments: true } } },
    });
    if (!row) {
      throw Object.assign(new Error('Training course not found'), { statusCode: 404 });
    }
    const [enriched] = await this.enrichCourses([row]);
    let viewerEnrolment = null;
    if (viewerUserId) {
      viewerEnrolment = await prisma.courseEnrolment.findUnique({
        where: { courseId_userId: { courseId, userId: viewerUserId } },
      });
    }
    return {
      ...enriched,
      viewerEnrolment,
    };
  }

  async getMyCourses(userId: string) {
    const [authoredRaw, enrolments] = await Promise.all([
      prisma.trainingCourse.findMany({
        where: { ownerUserId: userId },
        include: {
          enrolments: { orderBy: { enrolledAt: 'desc' } },
          _count: { select: { enrolments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.courseEnrolment.findMany({
        where: { userId },
        include: {
          course: { include: { _count: { select: { enrolments: true } } } },
        },
        orderBy: { enrolledAt: 'desc' },
      }),
    ]);

    const authoredCourses = await this.enrichCourses(authoredRaw);
    const enrolledCourses = await Promise.all(
      enrolments.map(async (en) => {
        const [course] = await this.enrichCourses([en.course]);
        return {
          ...en,
          course,
        };
      })
    );

    return { authoredCourses, enrolledCourses };
  }

  async createCourse(userId: string, role: string, input: CourseCreateInput) {
    let academyId = input.academyId || null;
    let coachProfileId = input.coachProfileId || null;

    if (!academyId && role === 'ACADEMY_OWNER') {
      const academy = await prisma.academy.findFirst({ where: { ownerId: userId } });
      academyId = academy?.id || null;
    }
    if (!coachProfileId && role === 'COACH') {
      const coach = await prisma.coachProfile.findFirst({ where: { userId } });
      coachProfileId = coach?.id || null;
    }

    const created = await prisma.trainingCourse.create({
      data: {
        title: input.title,
        sport: input.sport,
        academyId,
        coachProfileId,
        ownerUserId: userId,
        level: input.level,
        ageGroup: input.ageGroup,
        durationWeeks: input.durationWeeks,
        sessionsCount: input.sessionsCount,
        scheduleSummary: input.scheduleSummary,
        feeInr: input.feeInr,
        maxSeats: input.maxSeats,
        curriculumJson: JSON.stringify(input.curriculum || []),
        description: input.description || null,
        status: input.status,
      },
      include: { _count: { select: { enrolments: true } } },
    });

    const [enriched] = await this.enrichCourses([created]);
    return enriched;
  }

  async updateCourse(courseId: string, userId: string, role: string, updates: Partial<CourseCreateInput>) {
    const existing = await prisma.trainingCourse.findUnique({ where: { id: courseId } });
    if (!existing) throw Object.assign(new Error('Course not found'), { statusCode: 404 });

    const isAdmin = role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN';
    if (!isAdmin && existing.ownerUserId !== userId) {
      throw Object.assign(new Error('Only the course owner can edit this course'), { statusCode: 403 });
    }

    const updated = await prisma.trainingCourse.update({
      where: { id: courseId },
      data: {
        ...(updates.title !== undefined ? { title: updates.title } : {}),
        ...(updates.status !== undefined ? { status: updates.status } : {}),
        ...(updates.feeInr !== undefined ? { feeInr: updates.feeInr } : {}),
        ...(updates.maxSeats !== undefined ? { maxSeats: updates.maxSeats } : {}),
        ...(updates.scheduleSummary !== undefined ? { scheduleSummary: updates.scheduleSummary } : {}),
        ...(updates.description !== undefined ? { description: updates.description } : {}),
        ...(updates.curriculum !== undefined ? { curriculumJson: JSON.stringify(updates.curriculum) } : {}),
      },
      include: { _count: { select: { enrolments: true } } },
    });
    const [enriched] = await this.enrichCourses([updated]);
    return enriched;
  }

  async enrolInCourse(courseId: string, userId: string) {
    const course = await prisma.trainingCourse.findUnique({
      where: { id: courseId },
      include: { _count: { select: { enrolments: true } } },
    });
    if (!course) throw Object.assign(new Error('Course not found'), { statusCode: 404 });
    if (course.status !== 'PUBLISHED') {
      throw Object.assign(new Error('Course is not currently open for enrolment'), { statusCode: 400 });
    }

    const existing = await prisma.courseEnrolment.findUnique({
      where: { courseId_userId: { courseId, userId } },
    });
    if (existing) {
      throw Object.assign(new Error('You are already enrolled in this course'), { statusCode: 409 });
    }

    if ((course._count?.enrolments || 0) >= course.maxSeats) {
      throw Object.assign(new Error('Course capacity is full'), { statusCode: 409 });
    }

    const [user, athlete] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.athleteProfile.findFirst({ where: { userId } }),
    ]);

    let linkedInvoiceId: string | null = null;
    if (course.feeInr > 0 && course.academyId) {
      try {
        const sName = athlete?.displayName || user?.fullName || 'Sports Ghuru Athlete';
        const sPhone = athlete?.contactPhone || user?.phone || '9000000000';
        let acadStudent = await prisma.academyStudent.findFirst({
          where: {
            academyId: course.academyId,
            ...(athlete?.id ? { athleteProfileId: athlete.id } : { studentName: sName }),
          },
        });
        if (!acadStudent) {
          acadStudent = await prisma.academyStudent.create({
            data: {
              academyId: course.academyId,
              athleteProfileId: athlete?.id || null,
              studentName: sName,
              guardianPhone: sPhone,
              sport: course.sport,
              ageCategory: course.ageGroup || 'Open',
              skillLevel: course.level || 'Beginner',
              admissionDate: new Date().toISOString().slice(0, 10),
            },
          });
        }
        const inv = await prisma.academyInvoice.create({
          data: {
            academyId: course.academyId,
            studentId: acadStudent.id,
            title: `Course Fee: ${course.title}`,
            amountInr: course.feeInr,
            dueDate: new Date().toISOString().slice(0, 10),
            status: 'ISSUED',
          },
        });
        linkedInvoiceId = inv.id;
      } catch {
        linkedInvoiceId = null;
      }
    }

    const enrolment = await prisma.courseEnrolment.create({
      data: {
        courseId,
        userId,
        athleteProfileId: athlete?.id || null,
        studentName: athlete?.displayName || user?.fullName || 'Sports Ghuru Athlete',
        contactPhone: athlete?.contactPhone || user?.phone || null,
        progressPct: 0,
        attendanceCount: 0,
        paymentStatus: course.feeInr === 0 ? 'WAIVED' : 'PENDING',
        amountPaidInr: 0,
        invoiceId: linkedInvoiceId,
        status: 'ENROLLED',
      },
    });

    if (course.ownerUserId && course.ownerUserId !== userId) {
      await createNotification({
        userId: course.ownerUserId,
        type: 'ADMISSION',
        title: `New Enrolment: ${course.title}`,
        message: `${enrolment.studentName} enrolled in your ${course.sport} training course.`,
        linkUrl: `/courses/${courseId}`,
      });
    }

    return enrolment;
  }

  async markEnrolmentAttendance(enrolId: string, userId: string, role: string, sessionsAttendedDelta = 1) {
    const enrol = await prisma.courseEnrolment.findUnique({
      where: { id: enrolId },
      include: { course: true },
    });
    if (!enrol) throw Object.assign(new Error('Enrolment record not found'), { statusCode: 404 });

    const isAdmin = role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN';
    if (!isAdmin && enrol.course.ownerUserId !== userId) {
      throw Object.assign(new Error('Only the course coach, academy owner, or admin can record attendance.'), {
        statusCode: 403,
      });
    }

    const maxSess = Math.max(1, enrol.course.sessionsCount || 12);
    const nextAttendance = Math.min(maxSess, Math.max(0, (enrol.attendanceCount || 0) + sessionsAttendedDelta));
    const suggestedPct = Math.min(100, Math.round((nextAttendance / maxSess) * 100));
    const nextPct = Math.max(enrol.progressPct || 0, suggestedPct);
    const isComplete = nextPct >= 100;

    const updated = await prisma.courseEnrolment.update({
      where: { id: enrolId },
      data: {
        attendanceCount: nextAttendance,
        progressPct: nextPct,
        status: isComplete ? 'COMPLETED' : enrol.status,
        completedAt: isComplete ? enrol.completedAt || new Date() : enrol.completedAt,
        certificateCode:
          isComplete && !enrol.certificateCode
            ? `SG-CERT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`
            : enrol.certificateCode,
      },
    });
    return updated;
  }

  async recordEnrolmentPayment(enrolId: string, userId: string, role: string, amountPaidInr?: number) {
    const enrol = await prisma.courseEnrolment.findUnique({
      where: { id: enrolId },
      include: { course: true },
    });
    if (!enrol) throw Object.assign(new Error('Enrolment record not found'), { statusCode: 404 });

    const isAdmin = role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN';
    if (!isAdmin && enrol.course.ownerUserId !== userId) {
      throw Object.assign(new Error('Only the academy owner, coach, or admin can mark course fee paid.'), {
        statusCode: 403,
      });
    }

    const paidAmt = amountPaidInr !== undefined ? Number(amountPaidInr) : enrol.course.feeInr;
    const updated = await prisma.courseEnrolment.update({
      where: { id: enrolId },
      data: {
        paymentStatus: 'PAID',
        amountPaidInr: paidAmt,
      },
    });

    if (enrol.invoiceId) {
      await prisma.academyInvoice.update({
        where: { id: enrol.invoiceId },
        data: {
          status: 'PAID',
          paidAmountInr: paidAmt,
          paidAt: new Date(),
          receiptNumber: `SG-RCPT-${Date.now().toString().slice(-6)}`,
        },
      }).catch(() => {});
    }

    return updated;
  }

  async updateEnrolmentProgress(enrolId: string, userId: string, role: string, input: CourseProgressInput) {
    const enrol = await prisma.courseEnrolment.findUnique({
      where: { id: enrolId },
      include: { course: true },
    });
    if (!enrol) throw Object.assign(new Error('Enrolment record not found'), { statusCode: 404 });

    const isAdmin = role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN';
    const isCourseOwner = enrol.course.ownerUserId === userId;
    if (!isAdmin && !isCourseOwner && enrol.userId !== userId) {
      throw Object.assign(new Error('Not authorised to update this course progress'), { statusCode: 403 });
    }

    if ((input.progressPct >= 100 || input.status === 'COMPLETED') && !isCourseOwner && !isAdmin) {
      throw Object.assign(
        new Error('Only the course coach or academy owner can certify 100% completion and issue the certificate. Athletes can self-log progress up to 90%.'),
        { statusCode: 403, code: 'OWNER_COMPLETION_REQUIRED' }
      );
    }

    const nextStatus = input.status || (input.progressPct >= 100 ? 'COMPLETED' : 'ENROLLED');
    const isCompleted = nextStatus === 'COMPLETED';
    const certCode =
      isCompleted && !enrol.certificateCode
        ? `SG-CERT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`
        : enrol.certificateCode;

    const updated = await prisma.courseEnrolment.update({
      where: { id: enrolId },
      data: {
        progressPct: input.progressPct,
        status: nextStatus,
        certificateCode: certCode,
        completedAt: isCompleted ? enrol.completedAt || new Date() : enrol.completedAt,
      },
    });

    if (isCompleted) {
      await createNotification({
        userId: enrol.userId,
        type: 'ADMISSION',
        title: `Course Certificate Issued: ${enrol.course.title}`,
        message: `Congratulations! Certificate ${certCode} issued for 100% completion of ${enrol.course.title}.`,
        linkUrl: `/courses/${enrol.courseId}`,
      });
    }

    return updated;
  }
}
