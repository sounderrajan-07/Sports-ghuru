import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';

export class FacilitiesController {
  async getFacilities(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const locality = req.query.locality as string | undefined;
      const facilityType = req.query.facilityType as string | undefined;

      const where: any = { isVerified: true };
      if (sport) where.sport = sport;
      if (locality) where.locality = locality;
      if (facilityType) where.facilityType = facilityType;

      const facilities = await prisma.sportsFacility.findMany({
        where,
        orderBy: { rating: 'desc' },
      });

      const formatted = facilities.map((f) => ({
        ...f,
        amenities: JSON.parse(f.amenitiesJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async getFacilityById(req: Request, res: Response, next: NextFunction) {
    try {
      const facility = await prisma.sportsFacility.findUnique({
        where: { id: req.params.id },
      });

      if (!facility) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Facility not found' } });
      }

      res.json({
        success: true,
        data: {
          ...facility,
          amenities: JSON.parse(facility.amenitiesJson || '[]'),
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

