import { prisma } from '../../utils/prisma.js';
import { AcademyCreateInput } from '@sports-ghuru/shared';
import { academyTrustSummary } from '../../utils/trust.js';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class AcademiesService {
  async getPublicAcademies(filters: {
    sport?: string;
    locality?: string;
    city?: string;
    minFee?: number;
    maxFee?: number;
    hasTrial?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 12;
    const skip = (page - 1) * limit;

    const where: any = {
      verificationStatus: 'APPROVED',
    };

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { description: { contains: filters.search } },
        { sportsJson: { contains: filters.search } },
      ];
    }

    if (filters.sport) {
      if (filters.sport === 'GIRLS_SPORTS' || filters.sport === 'WOMEN') {
        where.OR = [
          { name: { contains: 'Girls' } },
          { name: { contains: 'Women' } },
          { name: { contains: 'Veera Mangai' } },
          { description: { contains: 'girls' } },
          { description: { contains: 'women' } },
          { facilitiesJson: { contains: 'Girls' } },
        ];
      } else {
        where.sportsJson = { contains: filters.sport };
      }
    }

    if (filters.hasTrial !== undefined) {
      where.hasFreeTrial = filters.hasTrial;
    }

    if (filters.locality || filters.city) {
      where.locations = {
        some: {
          ...(filters.locality ? { locality: { contains: filters.locality } } : {}),
          ...(filters.city ? { city: { contains: filters.city } } : {}),
        },
      };
    }

    const [total, academies] = await Promise.all([
      prisma.academy.count({ where }),
      prisma.academy.findMany({
        where,
        skip,
        take: limit,
        include: {
          locations: true,
          coaches: true,
        },
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }],
      }),
    ]);

    const formatted = academies.map((ac) => ({
      ...ac,
      sports: JSON.parse(ac.sportsJson || '[]'),
      ageGroups: JSON.parse(ac.ageGroupsJson || '[]'),
      facilities: JSON.parse(ac.facilitiesJson || '[]'),
    }));

    return {
      academies: formatted,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getFeaturedAcademies() {
    const academies = await prisma.academy.findMany({
      where: {
        verificationStatus: 'APPROVED',
        isFeatured: true,
      },
      take: 6,
      include: {
        locations: true,
      },
      orderBy: { rating: 'desc' },
    });

    return academies.map((ac) => ({
      ...ac,
      sports: JSON.parse(ac.sportsJson || '[]'),
      ageGroups: JSON.parse(ac.ageGroupsJson || '[]'),
      facilities: JSON.parse(ac.facilitiesJson || '[]'),
    }));
  }

  async getAcademyBySlug(slug: string) {
    const academy = await prisma.academy.findUnique({
      where: { slug },
      include: {
        locations: true,
        coaches: true,
        owner: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!academy) {
      const error: any = new Error('Academy not found');
      error.statusCode = 404;
      throw error;
    }

    const trustSummary = await academyTrustSummary(academy.id);

    return {
      ...academy,
      sports: JSON.parse(academy.sportsJson || '[]'),
      ageGroups: JSON.parse(academy.ageGroupsJson || '[]'),
      facilities: JSON.parse(academy.facilitiesJson || '[]'),
      trustSummary,
    };
  }

  async createAcademy(ownerId: string, input: AcademyCreateInput) {
    let slug = slugify(input.name);
    const existingSlug = await prisma.academy.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const academy = await prisma.academy.create({
      data: {
        ownerId,
        name: input.name,
        slug,
        tagline: input.tagline,
        description: input.description,
        primaryPhone: input.primaryPhone,
        primaryEmail: input.primaryEmail,
        website: input.website,
        sportsJson: JSON.stringify(input.sports),
        ageGroupsJson: JSON.stringify(input.ageGroups),
        facilitiesJson: JSON.stringify(input.facilities || []),
        monthlyFeeMin: input.monthlyFeeMin,
        monthlyFeeMax: input.monthlyFeeMax,
        hasFreeTrial: input.hasFreeTrial,
        logoUrl: input.logoUrl,
        coverImageUrl: input.coverImageUrl,
        verificationStatus: 'SUBMITTED', // Submitted upon creation
        locations: {
          create: input.locations.map((loc) => ({
            branchName: loc.branchName,
            addressLine1: loc.addressLine1,
            locality: loc.locality,
            city: loc.city || 'Chennai',
            pinCode: loc.pinCode,
            latitude: loc.latitude,
            longitude: loc.longitude,
          })),
        },
      },
      include: {
        locations: true,
      },
    });

    return {
      ...academy,
      sports: JSON.parse(academy.sportsJson),
      ageGroups: JSON.parse(academy.ageGroupsJson),
      facilities: JSON.parse(academy.facilitiesJson),
    };
  }

  async getMyAcademy(ownerId: string) {
    const academy = await prisma.academy.findFirst({
      where: { ownerId },
      include: {
        locations: true,
        coaches: true,
        subscriptions: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!academy) return null;

    return {
      ...academy,
      sports: JSON.parse(academy.sportsJson || '[]'),
      ageGroups: JSON.parse(academy.ageGroupsJson || '[]'),
      facilities: JSON.parse(academy.facilitiesJson || '[]'),
      activeSubscription: academy.subscriptions[0] || null,
    };
  }

  async updateAcademy(id: string, input: Partial<AcademyCreateInput>) {
    const updateData: any = {};
    if (input.name) updateData.name = input.name;
    if (input.tagline !== undefined) updateData.tagline = input.tagline;
    if (input.description) updateData.description = input.description;
    if (input.primaryPhone) updateData.primaryPhone = input.primaryPhone;
    if (input.primaryEmail) updateData.primaryEmail = input.primaryEmail;
    if (input.website !== undefined) updateData.website = input.website;
    if (input.sports) updateData.sportsJson = JSON.stringify(input.sports);
    if (input.ageGroups) updateData.ageGroupsJson = JSON.stringify(input.ageGroups);
    if (input.facilities) updateData.facilitiesJson = JSON.stringify(input.facilities);
    if (input.monthlyFeeMin !== undefined) updateData.monthlyFeeMin = input.monthlyFeeMin;
    if (input.monthlyFeeMax !== undefined) updateData.monthlyFeeMax = input.monthlyFeeMax;
    if (input.hasFreeTrial !== undefined) updateData.hasFreeTrial = input.hasFreeTrial;
    if (input.logoUrl) updateData.logoUrl = input.logoUrl;
    if (input.coverImageUrl) updateData.coverImageUrl = input.coverImageUrl;

    const updated = await prisma.academy.update({
      where: { id },
      data: updateData,
      include: { locations: true, coaches: true },
    });

    return {
      ...updated,
      sports: JSON.parse(updated.sportsJson),
      ageGroups: JSON.parse(updated.ageGroupsJson),
      facilities: JSON.parse(updated.facilitiesJson),
    };
  }
}

