import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.js';
import { prisma } from '../../utils/prisma.js';
import { generateLogoOptions, applyGeneratedLogo } from './ai-studio.service.js';
import { getMatchNarrative, submitMatchStoryToEditorial } from './match-narrative.service.js';
import { generateAthleteBioDraft, approveAthleteBio, getAthleteMilestones, getPublicSafeAthlete } from './athlete-passport.service.js';
import { getAiUsageSummary, normalizeAiLang } from './ai-gateway.service.js';
import { explainRuleViolation, inspectMatchAssistant, getMatchCommentaryWithTanglish } from './match-assistant.service.js';
import { draftTournamentReport, submitTournamentReportToEditorial } from './tournament-reporter.service.js';
import { proposeTournamentPlan, approveTournamentPlan } from './tournament-genius.service.js';
import { askAdminIntelligence } from './admin-intelligence.service.js';
import { askAthleteIntelligence } from './athlete-intelligence.service.js';
import { proposeTeamSelection, proposeTrainingPlan, approveTrainingPlan } from './coach-genius.service.js';
import { updateDiscoveryOptIn, searchOptedInTalent, sendTalentContactRequest } from './talent-discovery.service.js';
import { getCareerPathways } from './career-advisor.service.js';
import { predictMatchOutcome } from './match-predictor.service.js';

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

// --- AI FEATURES ADDENDUM — PHASE A ---
router.get('/usage', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'SPORTS_ADMIN', 'MODERATOR'].includes(req.user!.role)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Admin access required' } });
    }
    const days = Number(req.query.days) || 7;
    const data = await getAiUsageSummary(days);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/match-assistant/explain', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      sport: z.string().trim().min(1),
      ruleCode: z.string().trim().optional(),
      message: z.string().trim().optional(),
      matchId: z.string().trim().optional().nullable(),
      lang: z.string().trim().optional(),
    }).parse(req.body || {});
    const data = await explainRuleViolation({
      userId: req.user!.userId,
      userRole: req.user!.role,
      sport: body.sport,
      ruleCode: body.ruleCode,
      message: body.message,
      matchId: body.matchId || null,
      lang: normalizeAiLang(body.lang),
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/match-assistant/:matchId/inspect', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await inspectMatchAssistant(req.params.matchId, normalizeAiLang(req.query.lang), {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/match-assistant/:matchId/commentary', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await getMatchCommentaryWithTanglish(req.params.matchId, normalizeAiLang(req.query.lang));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tournament-reporter/:tournamentId/draft', async (req: AuthenticatedRequest, res, next) => {
  try {
    const lang = normalizeAiLang(req.body?.lang);
    const data = await draftTournamentReport(req.params.tournamentId, lang, {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tournament-reporter/:tournamentId/submit', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      lang: z.string().optional(),
      customHeadline: z.string().trim().max(180).optional(),
      customBody: z.string().trim().max(8000).optional(),
    }).parse(req.body || {});
    const data = await submitTournamentReportToEditorial(req.user!.userId, req.params.tournamentId, {
      lang: normalizeAiLang(body.lang),
      customHeadline: body.customHeadline,
      customBody: body.customBody,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// --- AI FEATURES ADDENDUM — PHASE B ---
router.post('/tournament-genius/propose', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      tournamentId: z.string().optional().nullable(),
      sport: z.string().trim().min(1),
      teamNames: z.array(z.string()).optional(),
      teamCount: z.number().int().min(2).max(64).optional(),
      format: z.enum(['AUTO', 'KNOCKOUT', 'LEAGUE', 'GROUP_PLUS_KNOCKOUT']).optional(),
      days: z.number().int().min(1).max(14),
      startDate: z.string().trim().min(8),
      startTime: z.string().optional(),
      dailyEndTime: z.string().optional(),
      matchDurationMinutes: z.number().int().min(15).max(300).optional(),
      restGapMinutes: z.number().int().min(0).max(180).optional(),
      venues: z.array(z.string()).optional(),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await proposeTournamentPlan(
      { ...body, lang: normalizeAiLang(body.lang) },
      { userId: req.user!.userId, role: req.user!.role }
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tournament-genius/:tournamentId/approve', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      recommendedFormat: z.string().optional(),
      fixtures: z.array(z.object({
        roundName: z.string(),
        matchNumber: z.number(),
        team1Name: z.string(),
        team2Name: z.string(),
        venueName: z.string(),
        scheduledDate: z.string(),
        scheduledTime: z.string(),
      })).min(1),
    }).parse(req.body || {});
    const data = await approveTournamentPlan(
      req.params.tournamentId,
      { userId: req.user!.userId, role: req.user!.role },
      body.fixtures,
      body.recommendedFormat
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-intelligence/ask', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'SPORTS_ADMIN', 'MODERATOR'].includes(req.user!.role)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Admin access required' } });
    }
    const body = z.object({
      question: z.string().trim().min(2).max(300),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await askAdminIntelligence(body.question, normalizeAiLang(body.lang), {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// --- AI FEATURES ADDENDUM — PHASE C ---
router.post('/athlete-intelligence/:athleteId/ask', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      question: z.string().trim().min(2).max(300).default('Why did my performance improve or decline?'),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await askAthleteIntelligence(req.params.athleteId, body.question, normalizeAiLang(body.lang), {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/coach-genius/team-selector', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      teamId: z.string().trim().min(1),
      sport: z.string().trim().min(1),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await proposeTeamSelection(
      { ...body, lang: normalizeAiLang(body.lang) },
      { userId: req.user!.userId, role: req.user!.role }
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/coach-genius/training-plan/propose', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      sport: z.string().trim().min(1),
      focusArea: z.string().trim().min(2),
      level: z.string().optional(),
      weeks: z.number().int().min(1).max(12).optional(),
      coachFeedback: z.string().optional(),
      athleteProfileId: z.string().optional().nullable(),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await proposeTrainingPlan(
      { ...body, lang: normalizeAiLang(body.lang) },
      { userId: req.user!.userId, role: req.user!.role }
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/coach-genius/training-plan/approve', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      title: z.string().trim().min(2),
      sport: z.string().trim().min(1),
      objective: z.string().trim().min(2),
      level: z.string().optional(),
      durationWeeks: z.number().int().min(1).max(12).optional(),
      drills: z.array(z.any()),
    }).parse(req.body || {});
    const data = await approveTrainingPlan(req.user!.userId, body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// --- AI FEATURES ADDENDUM — PHASE D ---
router.patch('/talent-discovery/:athleteId/opt-in', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      optedIn: z.boolean(),
      guardianConsent: z.boolean().optional(),
    }).parse(req.body || {});
    const data = await updateDiscoveryOptIn(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.athleteId,
      body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/talent-discovery/search', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      sport: z.string().optional(),
      ageCategory: z.string().optional(),
      city: z.string().optional(),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await searchOptedInTalent(
      { ...body, lang: normalizeAiLang(body.lang) },
      { userId: req.user!.userId, role: req.user!.role }
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/talent-discovery/:athleteId/contact-request', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({ message: z.string().trim().max(400).default('') }).parse(req.body || {});
    const data = await sendTalentContactRequest(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.athleteId,
      body.message
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/career-advisor/pathways', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({
      sport: z.string().trim().min(1),
      isMinor: z.boolean().optional(),
      lang: z.string().optional(),
    }).parse(req.body || {});
    const data = await getCareerPathways(
      { sport: body.sport, isMinor: body.isMinor, lang: normalizeAiLang(body.lang) },
      { userId: req.user!.userId, role: req.user!.role }
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// --- AI FEATURES ADDENDUM — PHASE E (THRESHOLD-GATED MATCH PREDICTOR) ---
router.get('/match-predictor/:matchId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await predictMatchOutcome(req.params.matchId, normalizeAiLang(req.query.lang), {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export const aiStudioRoutes = router;
