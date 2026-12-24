import { prisma } from '../../utils/prisma.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

const MIN_MATCHES_PER_TEAM = 5;
const MINOR_PATTERN = /\b(u-?8|u-?10|u-?11|u-?12|u-?13|u-?14|u-?15|u-?16|u-?17|u-?18|u-?19|junior|school|youth|kids|minor|sub-?junior)\b/i;

export async function predictMatchOutcome(
  matchId: string,
  lang: AiLanguage,
  actor?: { userId?: string | null; role?: string }
) {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      title: true,
      sport: true,
      team1Name: true,
      team2Name: true,
      competitionCategory: true,
      status: true,
    },
  });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'MATCH_PREDICTOR',
    lang,
    cacheKeySeed: `predict:${match.id}:${match.team1Name}:${match.team2Name}`,
    resourceType: 'ScoringMatch',
    resourceId: match.id,
    sources: [{ type: 'ScoringMatch', id: match.id, label: `${match.team1Name} vs ${match.team2Name}` }],
    deterministicFn: async () => {
      // GUARDRAIL 1: Never predict on minors' matches
      const categoryStr = `${match.competitionCategory || ''} ${match.title || ''}`;
      if (MINOR_PATTERN.test(categoryStr)) {
        return {
          matchId: match.id,
          available: false,
          reason: 'DISABLED_FOR_MINORS',
          message: 'Match predictor is disabled by default for youth/minor matches.',
          bettingDisclaimer: 'Predictions are never intended for betting or wagering.',
        };
      }

      // Query historical completed matches for both teams in the same sport
      const [t1History, t2History] = await Promise.all([
        prisma.scoringMatch.findMany({
          where: {
            id: { not: match.id },
            sport: match.sport,
            status: 'COMPLETED',
            OR: [{ team1Name: match.team1Name }, { team2Name: match.team1Name }],
          },
          select: { id: true, team1Name: true, team2Name: true, winnerName: true },
        }),
        prisma.scoringMatch.findMany({
          where: {
            id: { not: match.id },
            sport: match.sport,
            status: 'COMPLETED',
            OR: [{ team1Name: match.team2Name }, { team2Name: match.team2Name }],
          },
          select: { id: true, team1Name: true, team2Name: true, winnerName: true },
        }),
      ]);

      // GUARDRAIL 2: Honest "not enough data" — NEVER fabricate a percentage!
      if (t1History.length < MIN_MATCHES_PER_TEAM || t2History.length < MIN_MATCHES_PER_TEAM) {
        return {
          matchId: match.id,
          available: false,
          reason: 'NOT_ENOUGH_DATA',
          minRequiredPerTeam: MIN_MATCHES_PER_TEAM,
          team1CompletedMatches: t1History.length,
          team2CompletedMatches: t2History.length,
          message: `Not enough historical data yet (${match.team1Name}: ${t1History.length}/${MIN_MATCHES_PER_TEAM}, ${match.team2Name}: ${t2History.length}/${MIN_MATCHES_PER_TEAM} completed matches).`,
          bettingDisclaimer: 'For match preview discussion only — never for betting or wagering.',
        };
      }

      const winsOf = (rows: typeof t1History, teamName: string) =>
        rows.filter((r) => String(r.winnerName || '').toLowerCase() === teamName.toLowerCase()).length;

      const t1Wins = winsOf(t1History, match.team1Name);
      const t2Wins = winsOf(t2History, match.team2Name);
      const t1Rate = (t1Wins + 1) / (t1History.length + 2); // Laplace smoothed
      const t2Rate = (t2Wins + 1) / (t2History.length + 2);

      const h2h = t1History.filter(
        (r) =>
          r.team1Name.toLowerCase() === match.team2Name.toLowerCase() ||
          r.team2Name.toLowerCase() === match.team2Name.toLowerCase()
      );
      const t1H2hWins = winsOf(h2h, match.team1Name);
      const rawT1 = (t1Rate / Math.max(0.01, t1Rate + t2Rate)) * 100;
      const team1EstimatePct = Math.round(Math.max(15, Math.min(85, rawT1)));
      const team2EstimatePct = 100 - team1EstimatePct;
      const minSamples = Math.min(t1History.length, t2History.length);
      const uncertaintyMargin = minSamples >= 12 ? 12 : 18;

      return {
        matchId: match.id,
        available: true,
        label: 'Estimate, not a guarantee',
        bettingDisclaimer: 'For match preview discussion only — never for betting or wagering.',
        confidence: minSamples >= 12 ? 'MEDIUM' : 'LOW',
        uncertaintyMarginPct: uncertaintyMargin,
        estimate: {
          team1Name: match.team1Name,
          team1EstimatePct,
          team2Name: match.team2Name,
          team2EstimatePct,
        },
        factors: [
          `${match.team1Name}: ${t1Wins}W in ${t1History.length} completed ${match.sport} match(es)`,
          `${match.team2Name}: ${t2Wins}W in ${t2History.length} completed ${match.sport} match(es)`,
          `Head-to-head sample: ${h2h.length} match(es) (${match.team1Name} wins: ${t1H2hWins})`,
          `Uncertainty band: ±${uncertaintyMargin}%`,
        ],
      };
    },
  });
}
