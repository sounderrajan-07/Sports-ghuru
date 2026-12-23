import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.js';
import { prisma } from '../../utils/prisma.js';
import { generateLogoOptions, applyGeneratedLogo } from './ai-studio.service.js';
import { getMatchNarrative, submitMatchStoryToEditorial } from './match-narrative.service.js';
import { generateAthleteBioDraft, approveAthleteBio, getAthleteMilestones, getPublicSafeAthlete } from './athlete-passport.service.js';

const router = Router();

router.get('/matches/:matchId/narrative', async (req, res, next) => {
  try {
    const data = await getMatchNarrative(req.params.matchId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/athletes/:id/milestones', async (req, res, next) => {
  try {
    const data = await getAthleteMilestones(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/athletes/:slug/passport', async (req, res, next) => {
  try {
    const data = await getPublicSafeAthlete(req.params.slug);
    if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Athlete not found' } });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.post('/logos/generate', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      nameEn: z.string().trim().min(1),
      nameTa: z.string().trim().optional(),
      sport: z.string().trim().default('Cricket'),
      locality: z.string().trim().optional(),
      primaryColor: z.string().trim().optional(),
      secondaryColor: z.string().trim().optional(),
      style: z.string().trim().optional(),
    }).parse(req.body);

    const data = await generateLogoOptions(req.user!.userId, body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/logos/apply', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      targetType: z.enum(['TOURNAMENT', 'TEAM', 'ATHLETE', 'ACADEMY']),
      targetId: z.string().min(1),
      nameEn: z.string().min(1),
      nameTa: z.string().optional(),
      sport: z.string().default('Cricket'),
      locality: z.string().optional(),
      style: z.string().default('SHIELD'),
      primaryColor: z.string().default('#064E3B'),
      secondaryColor: z.string().default('#A3E635'),
      svgDataUrl: z.string().min(10),
    }).parse(req.body);

    const asset = await applyGeneratedLogo(req.user!.userId, body);
    res.status(201).json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
});

router.get('/brand-kit', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopeType = String(req.query.scopeType || 'ORGANISER');
    const kit = await prisma.brandKit.findUnique({
      where: { ownerUserId_scopeType: { ownerUserId: req.user!.userId, scopeType } },
    });
    res.json({ success: true, data: kit });
  } catch (err) {
    next(err);
  }
});

router.put('/brand-kit', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      scopeType: z.enum(['ORGANISER', 'ACADEMY']).default('ORGANISER'),
      scopeId: z.string().optional().nullable(),
      brandName: z.string().trim().min(1),
      logoUrl: z.string().optional().nullable(),
      primaryColor: z.string().default('#10B981'),
      secondaryColor: z.string().default('#A3E635'),
      sponsorName: z.string().optional().nullable(),
      sponsorLogoUrl: z.string().optional().nullable(),
    }).parse(req.body);

    const saved = await prisma.brandKit.upsert({
      where: { ownerUserId_scopeType: { ownerUserId: req.user!.userId, scopeType: body.scopeType } },
      update: {
        scopeId: body.scopeId || null,
        brandName: body.brandName,
        logoUrl: body.logoUrl || null,
        primaryColor: body.primaryColor,
        secondaryColor: body.secondaryColor,
        sponsorName: body.sponsorName || null,
        sponsorLogoUrl: body.sponsorLogoUrl || null,
      },
      create: {
        ownerUserId: req.user!.userId,
        scopeType: body.scopeType,
        scopeId: body.scopeId || null,
        brandName: body.brandName,
        logoUrl: body.logoUrl || null,
        primaryColor: body.primaryColor,
        secondaryColor: body.secondaryColor,
        sponsorName: body.sponsorName || null,
        sponsorLogoUrl: body.sponsorLogoUrl || null,
      },
    });
    res.json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
});

// Phase 4: Match Narrative, EN/TA Commentary Edit & Editorial Story Draft
router.patch('/matches/:matchId/events/:eventId/commentary', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { en, ta } = z.object({
      en: z.string().trim().min(1),
      ta: z.string().trim().optional(),
    }).parse(req.body);

    const existing = await prisma.matchEvent.findUnique({ where: { id: req.params.eventId } });
    if (!existing || existing.matchId !== req.params.matchId) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Match event not found' } });
    }
    let payload: any = {};
    try { payload = JSON.parse(existing.payloadJson || '{}'); } catch {}
    if (ta !== undefined) payload.commentaryTa = ta;

    const updated = await prisma.matchEvent.update({
      where: { id: existing.id },
      data: { commentary: en, payloadJson: JSON.stringify(payload) },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/matches/:matchId/story-draft', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { title } = z.object({ title: z.string().trim().optional() }).parse(req.body || {});
    const article = await submitMatchStoryToEditorial(req.user!.userId, req.params.matchId, title);
    res.status(201).json({ success: true, data: article });
  } catch (err) {
    next(err);
  }
});

// Phase 5: Athlete AI Bio Draft (EN/TA with approval) & Guardian Minor Privacy Control
router.post('/athletes/:id/bio-draft', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await generateAthleteBioDraft(req.user!.userId, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/athletes/:id/bio-approve', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({ bioEn: z.string().optional(), bioTa: z.string().optional() }).parse(req.body || {});
    const data = await approveAthleteBio(req.user!.userId, req.params.id, body.bioEn, body.bioTa);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/athletes/:id/guardian-privacy', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { isMinor, isPublic, schoolName } = z.object({
      isMinor: z.boolean().optional(),
      isPublic: z.boolean().optional(),
      schoolName: z.string().optional().nullable(),
    }).parse(req.body || {});

    const updated = await prisma.athleteProfile.update({
      where: { id: req.params.id },
      data: {
        guardianUserId: req.user!.userId,
        ...(isMinor !== undefined && { isMinor }),
        ...(isPublic !== undefined && { isPublic }),
        ...(schoolName !== undefined && { schoolName }),
      },
      select: { id: true, isMinor: true, isPublic: true, guardianUserId: true },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export const aiStudioRoutes = router;
