import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { createNotification } from '../../utils/audit.js';
import { validateIndianMobile } from '@sports-ghuru/shared';

const campRegisterSchema = z.object({
  participantName: z.string().trim().min(2, 'Participant name is required'),
  phone: z.string().trim().min(10, 'Valid 10-digit mobile number is required'),
  email: z.string().trim().email('Valid email is required').optional().or(z.literal('')),
  age: z.coerce.number().int().min(4).max(75).optional(),
});

export class CampsController {
  async getCamps(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const where: any = { status: 'OPEN' };
      if (sport) where.sport = sport;

      const camps = await prisma.camp.findMany({
        where,
        orderBy: { startDate: 'asc' },
      });

      res.json({
        success: true,
        data: camps,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCampById(req: Request, res: Response, next: NextFunction) {
    try {
      const camp = await prisma.camp.findUnique({
        where: { id: req.params.id },
      });

      if (!camp) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Camp not found' } });
      }

      res.json({
        success: true,
        data: camp,
      });
    } catch (err) {
      next(err);
    }
  }

  async registerForCamp(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = campRegisterSchema.parse(req.body);
      const mobile = validateIndianMobile(parsed.phone);
      if (!mobile.valid) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: mobile.error || 'Enter a valid 10-digit mobile number' },
        });
      }

      const camp = await prisma.camp.findUnique({ where: { id: req.params.id } });
      if (!camp) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Camp not found' } });
      }
      if (camp.status !== 'OPEN') {
        return res.status(400).json({ success: false, error: { code: 'CAMP_CLOSED', message: 'Registrations for this camp are closed' } });
      }
      if (camp.registeredCount >= camp.capacity) {
        return res.status(409).json({ success: false, error: { code: 'CAMP_FULL', message: 'This camp is already at full capacity' } });
      }

      const updated = await prisma.camp.update({
        where: { id: camp.id },
        data: { registeredCount: { increment: 1 } },
      });

      if (req.user?.userId) {
        await createNotification({
          userId: req.user.userId,
          type: 'BOOKING',
          title: `Camp Registration Confirmed — ${camp.title}`,
          message: `${parsed.participantName} is registered for ${camp.title} (${camp.startDate} to ${camp.endDate}).`,
          linkUrl: '/camps',
        });
      }

      res.status(201).json({
        success: true,
        data: {
          camp: updated,
          registration: {
            campId: camp.id,
            participantName: parsed.participantName,
            phone: mobile.digits,
            status: 'CONFIRMED',
          },
        },
        message: `Registration confirmed for ${camp.title}!`,
      });
    } catch (err) {
      next(err);
    }
  }
}

