import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

export async function proposeTeamSelection(
  input: { teamId: string; sport: string; lang?: AiLanguage },
  actor?: { userId?: string | null; role?: string }
) {
  const team = await prisma.team.findUnique({ where: { id: input.teamId } });
  if (!team) throw Object.assign(new Error('Team not found'), { statusCode: 404 });

  const members = await prisma.teamMember.findMany({
    where: { teamId: input.teamId, isActive: true },
    orderBy: { joinedAt: 'asc' },
  });

  const athleteIds = members.map((m) => m.athleteProfileId).filter(Boolean) as string[];
  const [statsRows, assessRows] = await Promise.all([
    athleteIds.length > 0 ? prisma.playerMatchStat.findMany({ where: { athleteProfileId: { in: athleteIds } } }) : [],
    athleteIds.length > 0 ? prisma.coachAssessment.findMany({ where: { athleteProfileId: { in: athleteIds } } }) : [],
  ]);

  const targetCount = input.sport.toLowerCase() === 'kabaddi' ? 7 : input.sport.toLowerCase() === 'basketball' ? 5 : input.sport.toLowerCase() === 'volleyball' ? 6 : 11;

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'COACH_GENIUS',
    lang: input.lang || 'en',
    cacheKeySeed: `selector:${input.teamId}:${members.length}:${statsRows.length}:${assessRows.length}`,
    resourceType: 'Team',
    resourceId: input.teamId,
    sources: [
      { type: 'Team', id: input.teamId, label: team.name },
      ...members.slice(0, 11).map((m) => ({ type: 'TeamMember', id: m.id, label: m.playerName })),
    ],
    deterministicFn: () => {
      const scored = members
        .map((m) => {
          const eligible = m.eligibilityStatus === 'ELIGIBLE';
          const pStats = statsRows.filter((s) => s.athleteProfileId === m.athleteProfileId);
          const pAssess = assessRows.filter((a) => a.athleteProfileId === m.athleteProfileId);
          const score = (eligible ? 60 : -100) + pStats.length * 12 + pAssess.length * 10;
          const reason = eligible
            ? `ELIGIBLE · Role: ${m.role || 'Player'} · ${pStats.length} match stat(s) · ${pAssess.length} assessment(s)`
            : `Excluded (${m.eligibilityStatus}) — resolve eligibility before selection`;
          return {
            memberId: m.id,
            athleteProfileId: m.athleteProfileId,
            playerName: m.playerName,
            role: m.role || 'Player',
            eligibilityStatus: m.eligibilityStatus,
            score,
            reason,
          };
        })
        .sort((a, b) => b.score - a.score);

      const eligible = scored.filter((p) => p.eligibilityStatus === 'ELIGIBLE');
      return {
        teamId: team.id,
        teamName: team.name,
        sport: input.sport,
        targetLineupSize: targetCount,
        coachOverrideAllowed: true,
        suggestedLineup: eligible.slice(0, targetCount),
        benchOrExcluded: scored.filter((p) => !eligible.slice(0, targetCount).includes(p)),
      };
    },
  });
}

export async function proposeTrainingPlan(
  input: {
    sport: string;
    focusArea: string;
    level?: string;
    weeks?: number;
    coachFeedback?: string;
    athleteProfileId?: string | null;
    lang?: AiLanguage;
  },
  actor: { userId: string; role: string }
) {
  const sport = String(input.sport || 'Cricket').trim();
  const focus = String(input.focusArea || 'Fundamentals & Fitness').trim();
  const level = String(input.level || 'Intermediate').trim();
  const weeks = Math.max(1, Math.min(12, Number(input.weeks) || 4));
  const feedback = String(input.coachFeedback || '').trim();

  return runAiTask({
    userId: actor.userId,
    userRole: actor.role,
    persona: 'COACH_GENIUS',
    lang: input.lang || 'en',
    cacheKeySeed: `tplan:${sport}:${focus}:${level}:${weeks}:${feedback.slice(0, 60)}`,
    resourceType: 'TrainingPlan',
    resourceId: input.athleteProfileId || null,
    sources: [
      { type: 'PLAN_REQUEST', id: `${sport}:${focus}`, label: `${sport} ${weeks}-week plan` },
      ...(input.athleteProfileId ? [{ type: 'AthleteProfile', id: input.athleteProfileId }] : []),
    ],
    deterministicFn: () => {
      const drills = Array.from({ length: weeks }, (_, idx) => {
        const w = idx + 1;
        return {
          week: w,
          title: `Week ${w}: ${focus} (${w === 1 ? 'Baseline' : w === weeks ? 'Match Simulation' : 'Progression'})`,
          sessionsPerWeek: 4,
          focus: feedback && w >= 2 ? `${focus} — adapted for: ${feedback}` : focus,
          drills: [
            `Warm-up & mobility (15 mins)`,
            `${sport} technical block: ${focus} (35 mins)`,
            w === weeks ? 'Competitive scenario & review (30 mins)' : 'High-repetition skill drill (25 mins)',
            'Cool-down & coach log (10 mins)',
          ],
        };
      });

      return {
        requiresCoachApproval: true,
        title: `${sport} ${weeks}-Week ${focus} Plan (${level})`,
        sport,
        objective: feedback ? `${focus}. Adapted per coach feedback: ${feedback}` : `Structured ${level.toLowerCase()} development focused on ${focus}.`,
        level,
        durationWeeks: weeks,
        drills,
      };
    },
  });
}

export async function approveTrainingPlan(
  coachUserId: string,
  plan: { title: string; sport: string; objective: string; level?: string; durationWeeks?: number; drills: any[] }
) {
  let coach = await prisma.coachProfile.findFirst({ where: { userId: coachUserId } });
  if (!coach) {
    const user = await prisma.user.findUnique({ where: { id: coachUserId }, select: { fullName: true, phone: true, email: true } });
    coach = await prisma.coachProfile.create({
      data: {
        userId: coachUserId,
        fullName: user?.fullName || 'Coach',
        sport: plan.sport || 'Cricket',
        specialisation: 'General Coaching',
        qualificationsJson: '[]',
        locality: 'Chennai',
        contactPhone: user?.phone || '0000000000',
        contactEmail: user?.email || 'coach@sportsghuru.local',
        bio: 'Sports Ghuru Coach',
        experienceYears: 1,
        verificationStatus: 'APPROVED',
      },
    });
  }

  const saved = await prisma.trainingPlan.create({
    data: {
      coachProfileId: coach.id,
      title: String(plan.title || 'Coach Plan'),
      sport: String(plan.sport || 'Cricket'),
      objective: String(plan.objective || 'Skill development'),
      level: String(plan.level || 'Intermediate'),
      durationWeeks: Number(plan.durationWeeks) || 4,
      drillsJson: JSON.stringify(Array.isArray(plan.drills) ? plan.drills : []),
      isTemplate: false,
    },
  });

  await recordAuditLog({
    userId: coachUserId,
    action: 'AI_TRAINING_PLAN_APPROVED',
    resourceType: 'TrainingPlan',
    resourceId: saved.id,
    details: { title: saved.title, sport: saved.sport, durationWeeks: saved.durationWeeks },
  });

  return saved;
}
