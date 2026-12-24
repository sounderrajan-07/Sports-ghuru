import { prisma } from '../../utils/prisma.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

function extractPrimaryMetric(sport: string, stats: Record<string, any>): { label: string; value: number } {
  const s = String(sport || '').toLowerCase();
  if (s === 'cricket') {
    const runs = Number(stats.runs ?? stats.battingRuns ?? stats.runsScored ?? 0);
    return { label: 'runs', value: Number.isFinite(runs) ? runs : 0 };
  }
  if (s === 'football') {
    const contrib = Number(stats.goals ?? 0) + Number(stats.assists ?? 0);
    return { label: 'goal contributions', value: Number.isFinite(contrib) ? contrib : 0 };
  }
  if (s === 'kabaddi') {
    const pts = Number(stats.raidPoints ?? 0) + Number(stats.tacklePoints ?? 0) + Number(stats.points ?? 0);
    return { label: 'raid+tackle points', value: Number.isFinite(pts) ? pts : 0 };
  }
  if (s === 'basketball') {
    const pts = Number(stats.points ?? 0);
    return { label: 'points', value: Number.isFinite(pts) ? pts : 0 };
  }
  const generic = Number(stats.points ?? stats.score ?? stats.wins ?? 0);
  return { label: 'points', value: Number.isFinite(generic) ? generic : 0 };
}

export async function askAthleteIntelligence(
  athleteId: string,
  question: string,
  lang: AiLanguage,
  actor?: { userId?: string | null; role?: string }
) {
  const athlete = await prisma.athleteProfile.findUnique({
    where: { id: athleteId },
    select: { id: true, displayName: true, isMinor: true, city: true, interestedSportsJson: true },
  });
  if (!athlete) throw Object.assign(new Error('Athlete not found'), { statusCode: 404 });

  const [statRows, assessments] = await Promise.all([
    prisma.playerMatchStat.findMany({
      where: { athleteProfileId: athleteId },
      orderBy: { syncedAt: 'asc' },
      take: 30,
    }),
    prisma.coachAssessment.findMany({
      where: { athleteProfileId: athleteId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const matchIds = [...new Set(statRows.map((r) => r.matchId))];
  const matchMap = new Map<string, { title: string; sport: string; scheduledAt: string }>();
  if (matchIds.length > 0) {
    const matches = await prisma.scoringMatch.findMany({
      where: { id: { in: matchIds } },
      select: { id: true, title: true, sport: true, scheduledAt: true },
    });
    for (const m of matches) matchMap.set(m.id, { title: m.title, sport: m.sport, scheduledAt: m.scheduledAt });
  }

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'ATHLETE_INTELLIGENCE',
    lang,
    cacheKeySeed: `athint:${athleteId}:${statRows.length}:${String(question).slice(0, 80)}`,
    resourceType: 'AthleteProfile',
    resourceId: athleteId,
    sources: [
      { type: 'AthleteProfile', id: athleteId, label: athlete.displayName },
      ...statRows.slice(-8).map((r) => ({ type: 'PlayerMatchStat', id: r.id, label: matchMap.get(r.matchId)?.title || r.matchId })),
    ],
    deterministicFn: () => {
      // STRICT HONESTY RULE: If < 3 matches, never invent a trend!
      if (statRows.length < 3) {
        const msgEn = `Only ${statRows.length} recorded match(es) found for ${athlete.displayName}. At least 3 matches are needed before identifying any reliable improvement or decline trend.`;
        const msgTa = `${athlete.displayName}-க்கு ${statRows.length} போட்டி(கள்) மட்டுமே பதிவாகியுள்ளது. முன்னேற்றம் அல்லது சரிவைக் கணிக்க குறைந்தது 3 போட்டிகள் தேவை.`;
        const msgTg = `${athlete.displayName}-ku ${statRows.length} match(es) mattum dhaan record aagirukku. Trend solla at least 3 matches venum — fake guess panna maattom.`;

        const nextEn = [
          'Play and record at least 3 verified matches linked to your SG Athlete ID.',
          'Ask your coach to log a skill/fitness assessment.',
          'Track consistency across opponent levels before judging form.',
        ];
        return {
          athleteId: athlete.id,
          displayName: athlete.displayName,
          question,
          dataReadiness: 'THIN_DATA',
          matchesAnalyzed: statRows.length,
          assessmentsCount: assessments.length,
          trend: 'INSUFFICIENT_DATA',
          answer: lang === 'ta' ? msgTa : lang === 'tanglish' ? msgTg : msgEn,
          whatToRecordNext: nextEn,
          citations: statRows.map((r) => {
            let st: any = {};
            try { st = JSON.parse(r.statsJson || '{}'); } catch { st = {}; }
            const metric = extractPrimaryMetric(r.sport, st);
            return {
              matchId: r.matchId,
              matchTitle: matchMap.get(r.matchId)?.title || r.matchId,
              sport: r.sport,
              metricLabel: metric.label,
              metricValue: metric.value,
            };
          }),
          minorSafe: true,
        };
      }

      // Compute grounded earlier-half vs recent-half trend
      const series = statRows.map((r) => {
        let st: any = {};
        try { st = JSON.parse(r.statsJson || '{}'); } catch { st = {}; }
        const metric = extractPrimaryMetric(r.sport, st);
        return {
          matchId: r.matchId,
          matchTitle: matchMap.get(r.matchId)?.title || `Match ${r.matchId.slice(0, 6)}`,
          sport: r.sport,
          metricLabel: metric.label,
          metricValue: metric.value,
          syncedAt: r.syncedAt.toISOString(),
        };
      });

      const splitIdx = Math.max(1, Math.floor(series.length / 2));
      const earlier = series.slice(0, splitIdx);
      const recent = series.slice(splitIdx);
      const avg = (arr: typeof series) => arr.reduce((s, x) => s + x.metricValue, 0) / Math.max(1, arr.length);

      const earlierAvg = Math.round(avg(earlier) * 10) / 10;
      const recentAvg = Math.round(avg(recent) * 10) / 10;
      const delta = Math.round((recentAvg - earlierAvg) * 10) / 10;
      const metricLabel = series[series.length - 1].metricLabel;
      const trend = delta > 0.5 ? 'IMPROVED' : delta < -0.5 ? 'DECLINED' : 'STEADY';

      const citedEarlier = earlier.map((x) => `${x.matchTitle}: ${x.metricValue}`).join(', ');
      const citedRecent = recent.map((x) => `${x.matchTitle}: ${x.metricValue}`).join(', ');

      const answerEn = `Across ${series.length} recorded matches (${metricLabel}), form ${trend.toLowerCase()} from avg ${earlierAvg} (${citedEarlier}) to avg ${recentAvg} (${citedRecent}) — a change of ${delta >= 0 ? `+${delta}` : delta}.`;
      const answerTa = `${series.length} போட்டிகளில் (${metricLabel}), சராசரி ${earlierAvg}-லிருந்து ${recentAvg} ஆக மாறியுள்ளது (${delta >= 0 ? `+${delta}` : delta}).`;
      const answerTg = `${series.length} matches-la (${metricLabel}) avg ${earlierAvg}-la irundhu ${recentAvg} aagi ${trend.toLowerCase()} aagiduchu (${delta >= 0 ? `+${delta}` : delta}).`;

      const practiceSuggestions =
        trend === 'DECLINED'
          ? [`Review shot/decision selection from your lowest recent match (${recent.reduce((a, b) => (a.metricValue <= b.metricValue ? a : b)).matchTitle}).`, 'Book a focused 1-on-1 review session with your coach.']
          : ['Maintain current match routine and gradually raise training intensity.', 'Log a new coach assessment to track secondary metrics.'];

      return {
        athleteId: athlete.id,
        displayName: athlete.displayName,
        question,
        dataReadiness: 'READY',
        matchesAnalyzed: series.length,
        assessmentsCount: assessments.length,
        trend,
        metricLabel,
        earlierAvg,
        recentAvg,
        delta,
        answer: lang === 'ta' ? answerTa : lang === 'tanglish' ? answerTg : answerEn,
        practiceSuggestions,
        citations: series,
        minorSafe: true,
      };
    },
  });
}
