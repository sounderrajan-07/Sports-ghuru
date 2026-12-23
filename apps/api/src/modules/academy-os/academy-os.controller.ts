import { Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { recordAuditLog, createNotification } from '../../utils/audit.js';

export class AcademyOsController {
  async getOverview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const [
        activeStudents,
        totalBatches,
        totalBranches,
        invoices,
        pendingTrials,
        todayAttendance,
      ] = await Promise.all([
        prisma.academyStudent.count({ where: { academyId, status: 'ACTIVE' } }),
        prisma.academyBatch.count({ where: { academyId, isActive: true } }),
        prisma.academyBranch.count({ where: { academyId, isActive: true } }),
        prisma.academyInvoice.findMany({ where: { academyId } }),
        prisma.trialRequest.count({ where: { academyId, status: 'PENDING' } }),
        prisma.academyAttendance.count({
          where: { academyId, sessionDate: new Date().toISOString().slice(0, 10), status: 'PRESENT' },
        }),
      ]);

      const collectedRevenueInr = invoices.reduce((acc, inv) => acc + inv.paidAmountInr, 0);
      const pendingFeesInr = invoices
        .filter((inv) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status))
        .reduce((acc, inv) => acc + Math.max(0, inv.amountInr - inv.paidAmountInr), 0);
      const overdueCount = invoices.filter((inv) => inv.status === 'OVERDUE').length;

      res.json({
        success: true,
        data: {
          activeStudents,
          totalBatches,
          totalBranches,
          collectedRevenueInr,
          pendingFeesInr,
          overdueCount,
          pendingTrials,
          todayAttendance,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Academy ROI — "what Sports Ghuru delivered this month".
   * Trials received, conversion %, fees collected, batch fill rate, and
   * attendance drop-off / at-risk students computed from the last 45 days of
   * attendance (low rate or a sharp recent drop vs the prior period).
   */
  async getRoi(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const now = new Date();
      const monthParam = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : now.toISOString().slice(0, 7);
      const [y, m] = monthParam.split('-').map(Number);
      const monthStart = new Date(Date.UTC(y, m - 1, 1));
      const monthEnd = new Date(Date.UTC(y, m, 1));

      const toDateStr = (d: Date) => d.toISOString().slice(0, 10);
      const windowEnd = new Date(now.getTime());
      const windowMid = new Date(now.getTime() - 22 * 24 * 60 * 60 * 1000);
      const windowStart = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);

      const [trials, invoices, batches, students, attendanceRows] = await Promise.all([
        prisma.trialRequest.findMany({
          where: { academyId },
          select: { status: true, enrolmentOutcome: true, createdAt: true },
        }),
        prisma.academyInvoice.findMany({
          where: { academyId },
          select: { amountInr: true, paidAmountInr: true, status: true, paidAt: true },
        }),
        prisma.academyBatch.findMany({
          where: { academyId, isActive: true },
          select: { id: true, name: true, maxCapacity: true },
          orderBy: { name: 'asc' },
        }),
        prisma.academyStudent.findMany({
          where: { academyId, status: 'ACTIVE' },
          select: { id: true, studentName: true, batchId: true },
        }),
        prisma.academyAttendance.findMany({
          where: {
            academyId,
            sessionDate: { gte: toDateStr(windowStart), lte: toDateStr(windowEnd) },
          },
          select: { studentId: true, sessionDate: true, status: true },
        }),
      ]);

      const inMonth = (d: Date) => d >= monthStart && d < monthEnd;
      const trialsThisMonth = trials.filter((t) => inMonth(new Date(t.createdAt))).length;
      const enrolled = trials.filter(
        (t) => t.status === 'ENROLLED' || t.enrolmentOutcome === 'ENROLLED'
      ).length;
      const decided = trials.filter((t) =>
        ['COMPLETED', 'ENROLLED', 'NOT_ENROLLED'].includes(t.status) || t.enrolmentOutcome
      ).length;
      const conversionRate = decided ? Math.round((enrolled / decided) * 100) : 0;

      const feesCollectedAllInr = invoices.reduce((s, i) => s + i.paidAmountInr, 0);
      const feesCollectedThisMonthInr = invoices
        .filter((i) => i.paidAt && inMonth(new Date(i.paidAt)))
        .reduce((s, i) => s + i.paidAmountInr, 0);
      const feesOutstandingInr = invoices
        .filter((i) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status))
        .reduce((s, i) => s + Math.max(0, i.amountInr - i.paidAmountInr), 0);

      const studentsByBatch = new Map<string, number>();
      for (const s of students) {
        if (s.batchId) studentsByBatch.set(s.batchId, (studentsByBatch.get(s.batchId) || 0) + 1);
      }
      const batchFill = batches.map((b) => {
        const enrolledCount = studentsByBatch.get(b.id) || 0;
        return {
          batchId: b.id,
          batchName: b.name,
          capacity: b.maxCapacity,
          enrolled: enrolledCount,
          fillRate: b.maxCapacity ? Math.round((enrolledCount / b.maxCapacity) * 100) : 0,
        };
      });
      const totalCapacity = batchFill.reduce((s, b) => s + b.capacity, 0);
      const totalEnrolled = batchFill.reduce((s, b) => s + b.enrolled, 0);
      const overallFillRate = totalCapacity ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;

      // At-risk: low recent attendance, or a >=25pt drop vs the prior period.
      const midStr = toDateStr(windowMid);
      const perStudent = new Map<string, { recent: { total: number; attended: number }; prior: { total: number; attended: number } }>();
      for (const row of attendanceRows) {
        let bucket = perStudent.get(row.studentId);
        if (!bucket) {
          bucket = { recent: { total: 0, attended: 0 }, prior: { total: 0, attended: 0 } };
          perStudent.set(row.studentId, bucket);
        }
        const span = row.sessionDate >= midStr ? bucket.recent : bucket.prior;
        span.total += 1;
        if (['PRESENT', 'LATE'].includes(row.status)) span.attended += 1;
      }
      const studentNameById = new Map(students.map((s) => [s.id, s.studentName]));
      const batchNameById = new Map(batches.map((b) => [b.id, b.name]));
      const studentsAtRisk: Array<{
        studentId: string;
        studentName: string;
        batchName: string | null;
        recentRate: number;
        priorRate: number | null;
        reason: string;
      }> = [];
      for (const [studentId, bucket] of perStudent.entries()) {
        if (bucket.recent.total < 3) continue;
        const recentRate = Math.round((bucket.recent.attended / bucket.recent.total) * 100);
        const priorRate = bucket.prior.total >= 2
          ? Math.round((bucket.prior.attended / bucket.prior.total) * 100)
          : null;
        const dropped = priorRate !== null && priorRate - recentRate >= 25;
        if (recentRate < 60 || dropped) {
          const student = students.find((s) => s.id === studentId);
          studentsAtRisk.push({
            studentId,
            studentName: studentNameById.get(studentId) || 'Student',
            batchName: student?.batchId ? batchNameById.get(student.batchId) || null : null,
            recentRate,
            priorRate,
            reason: dropped ? 'Attendance dropping sharply' : 'Low attendance in last 3 weeks',
          });
        }
      }
      studentsAtRisk.sort((a, b) => a.recentRate - b.recentRate);

      const headline = `Sports Ghuru brought you ${trialsThisMonth} trial${trialsThisMonth === 1 ? '' : 's'} and ₹${feesCollectedThisMonthInr.toLocaleString('en-IN')} in fees this month.`;

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        success: true,
        data: {
          academyId,
          month: monthParam,
          headline,
          trials: {
            total: trials.length,
            thisMonth: trialsThisMonth,
            enrolled,
            decided,
            conversionRate,
          },
          fees: {
            collectedAllInr: feesCollectedAllInr,
            collectedThisMonthInr: feesCollectedThisMonthInr,
            outstandingInr: feesOutstandingInr,
          },
          batches: {
            overallFillRate,
            totalCapacity,
            totalEnrolled,
            byBatch: batchFill,
            nearFull: batchFill.filter((b) => b.fillRate >= 90),
          },
          attendance: {
            studentsAtRisk: studentsAtRisk.slice(0, 25),
            atRiskCount: studentsAtRisk.length,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }

  // --- BRANCHES ---
  async getBranches(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const branches = await prisma.academyBranch.findMany({
        where: { academyId: req.params.academyId },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: branches });
    } catch (err) {
      next(err);
    }
  }

  async createBranch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { name, locality, city, address, phone, operatingHours } = req.body;
      if (!name || !locality) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Branch name and locality required' } });
      }
      // Enforce SubscriptionPlan.maxLocations at API level
      const activeSub = await prisma.academySubscription.findFirst({
        where: { academyId, status: 'ACTIVE' },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      });
      const maxLocations = activeSub?.plan?.maxLocations ?? 1;
      const existingBranches = await prisma.academyBranch.count({ where: { academyId, isActive: true } });
      if (existingBranches >= maxLocations) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'PLAN_LIMIT_EXCEEDED',
            message: `Your current plan allows up to ${maxLocations} branch location(s). Upgrade your plan to add more.`,
          },
        });
      }
      const branch = await prisma.academyBranch.create({
        data: {
          academyId,
          name,
          locality,
          city: city || 'Chennai',
          address: address || null,
          phone: phone || null,
          operatingHours: operatingHours || '6:00 AM - 9:00 PM',
        },
      });
      res.status(201).json({ success: true, data: branch });
    } catch (err) {
      next(err);
    }
  }

  // --- BATCHES ---
  async getBatches(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const batches = await prisma.academyBatch.findMany({
        where: { academyId },
        orderBy: { createdAt: 'desc' },
      });
      const students = await prisma.academyStudent.findMany({
        where: { academyId, status: 'ACTIVE' },
        select: { batchId: true },
      });
      const countByBatch: Record<string, number> = {};
      students.forEach((s) => {
        if (s.batchId) countByBatch[s.batchId] = (countByBatch[s.batchId] || 0) + 1;
      });
      res.json({
        success: true,
        data: batches.map((b) => ({ ...b, enrolledCount: countByBatch[b.id] || 0 })),
      });
    } catch (err) {
      next(err);
    }
  }

  async createBatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { name, sport, ageGroup, skillLevel, coachName, scheduleText, maxCapacity, monthlyFeeInr, branchId } = req.body;
      if (!name || !sport) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Batch name and sport required' } });
      }
      const batch = await prisma.academyBatch.create({
        data: {
          academyId,
          branchId: branchId || null,
          name,
          sport,
          ageGroup: ageGroup || 'Open',
          skillLevel: skillLevel || 'All Levels',
          coachName: coachName || null,
          scheduleText: scheduleText || 'Mon, Wed, Fri • 5:00 PM - 6:30 PM',
          maxCapacity: Number(maxCapacity) || 20,
          monthlyFeeInr: Number(monthlyFeeInr) || 2000,
        },
      });
      res.status(201).json({ success: true, data: batch });
    } catch (err) {
      next(err);
    }
  }

  // --- STUDENTS (WITH CENTRAL ATHLETE LINKING) ---
  async getStudents(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const students = await prisma.academyStudent.findMany({
        where: { academyId },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: students });
    } catch (err) {
      next(err);
    }
  }

  async createStudent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { studentName, guardianName, guardianPhone, sport, ageCategory, skillLevel, batchId, branchId, athleteCodeOrSlug } = req.body;
      if (!studentName || !sport) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Student name and sport required' } });
      }

      // Check batch capacity if batchId provided
      if (batchId) {
        const batch = await prisma.academyBatch.findUnique({ where: { id: batchId } });
        if (!batch || batch.academyId !== academyId) {
          return res.status(400).json({ success: false, error: { code: 'INVALID_BATCH', message: 'Invalid batch for this academy' } });
        }
        const currentCount = await prisma.academyStudent.count({ where: { batchId, status: 'ACTIVE' } });
        if (currentCount >= batch.maxCapacity) {
          return res.status(400).json({ success: false, error: { code: 'BATCH_FULL', message: 'Selected batch has reached max capacity' } });
        }
      }

      // Link to central AthleteProfile if code/slug or matching phone exists
      let linkedAthleteId: string | null = null;
      if (athleteCodeOrSlug) {
        const found = await prisma.athleteProfile.findFirst({
          where: { OR: [{ athleteCode: athleteCodeOrSlug }, { shareSlug: athleteCodeOrSlug }] },
        });
        if (found) linkedAthleteId = found.id;
      } else if (guardianPhone) {
        const found = await prisma.athleteProfile.findFirst({
          where: { contactPhone: guardianPhone, displayName: { equals: studentName, mode: 'insensitive' } },
        });
        if (found) linkedAthleteId = found.id;
      }

      const student = await prisma.academyStudent.create({
        data: {
          academyId,
          branchId: branchId || null,
          batchId: batchId || null,
          athleteProfileId: linkedAthleteId,
          studentName,
          guardianName: guardianName || null,
          guardianPhone: guardianPhone || null,
          sport,
          ageCategory: ageCategory || 'Open',
          skillLevel: skillLevel || 'Beginner',
          status: 'ACTIVE',
          admissionDate: new Date().toISOString().slice(0, 10),
        },
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: 'ACADEMY_STUDENT_ENROLLED',
        resourceType: 'AcademyStudent',
        resourceId: student.id,
        details: { academyId, studentName, linkedAthleteId },
      });

      res.status(201).json({ success: true, data: student });
    } catch (err) {
      next(err);
    }
  }

  async updateStudent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId, studentId } = req.params;
      const existing = await prisma.academyStudent.findUnique({ where: { id: studentId } });
      if (!existing || existing.academyId !== academyId) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Student not found' } });
      }
      const { batchId, status, skillLevel } = req.body;
      const updated = await prisma.academyStudent.update({
        where: { id: studentId },
        data: {
          batchId: batchId !== undefined ? batchId : existing.batchId,
          status: status ?? existing.status,
          skillLevel: skillLevel ?? existing.skillLevel,
        },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  // --- ATTENDANCE ---
  async getAttendance(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { batchId, sessionDate } = req.query;
      const where: any = { academyId };
      if (batchId) where.batchId = String(batchId);
      if (sessionDate) where.sessionDate = String(sessionDate);

      const records = await prisma.academyAttendance.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      res.json({ success: true, data: records });
    } catch (err) {
      next(err);
    }
  }

  async markAttendance(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { batchId, sessionDate, entries } = req.body;
      if (!batchId || !sessionDate || !Array.isArray(entries)) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'batchId, sessionDate and entries array required' } });
      }

      const saved = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const item of entries) {
          const existing = await tx.academyAttendance.findFirst({
            where: { academyId, batchId, studentId: item.studentId, sessionDate },
          });
          if (existing) {
            results.push(
              await tx.academyAttendance.update({
                where: { id: existing.id },
                data: { status: item.status, markedByUserId: req.user!.userId, notes: item.notes || null },
              })
            );
          } else {
            results.push(
              await tx.academyAttendance.create({
                data: {
                  academyId,
                  batchId,
                  studentId: item.studentId,
                  sessionDate,
                  status: item.status || 'PRESENT',
                  markedByUserId: req.user!.userId,
                  notes: item.notes || null,
                },
              })
            );
          }
        }
        return results;
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: 'ACADEMY_ATTENDANCE_MARKED',
        resourceType: 'AcademyAttendance',
        resourceId: batchId,
        details: { academyId, sessionDate, count: saved.length },
      });

      res.json({ success: true, data: saved });
    } catch (err) {
      next(err);
    }
  }

  // --- INVOICES & FEES ---
  async getInvoices(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const invoices = await prisma.academyInvoice.findMany({
        where: { academyId: req.params.academyId },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: invoices });
    } catch (err) {
      next(err);
    }
  }

  async createInvoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId } = req.params;
      const { studentId, title, amountInr, dueDate } = req.body;
      if (!studentId || !title || !amountInr) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'studentId, title and amountInr required' } });
      }
      const invoice = await prisma.academyInvoice.create({
        data: {
          academyId,
          studentId,
          title,
          amountInr: Number(amountInr),
          dueDate: dueDate || new Date().toISOString().slice(0, 10),
          status: 'ISSUED',
        },
      });
      res.status(201).json({ success: true, data: invoice });
    } catch (err) {
      next(err);
    }
  }

  async recordInvoicePayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { academyId, invoiceId } = req.params;
      const { amountInr, paymentMethod } = req.body;

      const updated = await prisma.$transaction(async (tx) => {
        const inv = await tx.academyInvoice.findUnique({ where: { id: invoiceId } });
        if (!inv || inv.academyId !== academyId) {
          throw Object.assign(new Error('Invoice not found'), { statusCode: 404 });
        }
        const addAmount = Number(amountInr) || inv.amountInr - inv.paidAmountInr;
        const newPaid = Math.min(inv.amountInr, inv.paidAmountInr + addAmount);
        const newStatus = newPaid >= inv.amountInr ? 'PAID' : 'PARTIALLY_PAID';
        const receiptNumber = inv.receiptNumber || `SG-RCPT-${Date.now().toString().slice(-6)}`;

        return tx.academyInvoice.update({
          where: { id: invoiceId },
          data: {
            paidAmountInr: newPaid,
            status: newStatus,
            paymentMethod: paymentMethod || 'UPI',
            receiptNumber,
            paidAt: newStatus === 'PAID' ? new Date() : inv.paidAt,
          },
        });
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: 'ACADEMY_INVOICE_PAYMENT',
        resourceType: 'AcademyInvoice',
        resourceId: invoiceId,
        details: { academyId, paidAmountInr: updated.paidAmountInr, status: updated.status },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
}
