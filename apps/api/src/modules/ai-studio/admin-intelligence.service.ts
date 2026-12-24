import { prisma } from '../../utils/prisma.js';
import { AiLanguage, getAiUsageSummary, runAiTask } from './ai-gateway.service.js';

export async function askAdminIntelligence(
  question: string,
  lang: AiLanguage,
  actor: { userId: string; role: string }
) {
  const q = String(question || '').trim();
  const lower = q.toLowerCase();

  return runAiTask({
    userId: actor.userId,
    userRole: actor.role,
    persona: 'ADMIN_INTELLIGENCE',
    lang,
    cacheKeySeed: `adminq:${lower}`,
    resourceType: 'ADMIN_INTELLIGENCE',
    sources: [{ type: 'LIVE_POSTGRES_QUERY', id: 'admin_intelligence_qa', label: 'Real-time Sports Ghuru database' }],
    deterministicFn: async () => {
      // 1. Incomplete tournaments / pending results
      if (lower.includes('incomplete') || lower.includes('unfinished') || lower.includes('result') || (lower.includes('tournament') && lower.includes('pending'))) {
        const tournaments = await prisma.tournament.findMany({
          where: { status: { not: 'COMPLETED' } },
          select: { id: true, title: true, sport: true, status: true },
          orderBy: { createdAt: 'desc' },
          take: 50,
        });
        const pendingFixtures = await prisma.tournamentFixture.findMany({
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'WALKOVER'] } },
          select: { tournamentId: true },
        });
        const countMap = new Map<string, number>();
        for (const f of pendingFixtures) {
          countMap.set(f.tournamentId, (countMap.get(f.tournamentId) || 0) + 1);
        }
        const items = tournaments.map((t) => ({
          id: t.id,
          title: t.title,
          sport: t.sport,
          status: t.status,
          incompleteFixtures: countMap.get(t.id) || 0,
        }));
        return {
          question: q,
          intent: 'INCOMPLETE_TOURNAMENTS',
          answer: `Found ${items.length} tournament(s) not yet marked COMPLETED (${pendingFixtures.length} total unfinished fixture(s)).`,
          count: items.length,
          drillDownSection: 'tournaments',
          drillDownLabel: 'Open Tournaments List',
          records: items,
        };
      }

      // 2. Open disputes / reports
      if (lower.includes('dispute') || lower.includes('report') || lower.includes('fake') || lower.includes('suspicious') || lower.includes('flag')) {
        const [matchDisputes, contentReports] = await Promise.all([
          prisma.matchReport.findMany({ where: { status: 'OPEN' }, take: 30, select: { id: true, matchId: true, reportType: true, summary: true, status: true } }),
          prisma.contentReport.findMany({ where: { status: 'OPEN' }, take: 30, select: { id: true, resourceType: true, reason: true, status: true } }),
        ]);
        return {
          question: q,
          intent: 'DISPUTES_AND_FLAGS',
          answer: `Open queue has ${matchDisputes.length} match dispute(s) and ${contentReports.length} content report(s).`,
          count: matchDisputes.length + contentReports.length,
          drillDownSection: 'growth-trust',
          drillDownLabel: 'Open Growth & Trust Centre',
          records: [
            ...matchDisputes.map((d) => ({ kind: 'MATCH_DISPUTE', ...d })),
            ...contentReports.map((r) => ({ kind: 'CONTENT_REPORT', ...r })),
          ],
        };
      }

      // 3. Pending verifications (academies, coaches, match results)
      if (lower.includes('pending') || lower.includes('verif') || lower.includes('academy') || lower.includes('coach') || lower.includes('approval')) {
        const [pendingAcademies, pendingCoaches, pendingMatches] = await Promise.all([
          prisma.academy.findMany({ where: { verificationStatus: 'PENDING' }, select: { id: true, name: true }, take: 20 }),
          prisma.coachProfile.findMany({ where: { verificationStatus: 'PENDING' }, select: { id: true, fullName: true, sport: true }, take: 20 }),
          prisma.scoringMatch.findMany({ where: { status: 'RESULT_PENDING_APPROVAL' }, select: { id: true, title: true, sport: true }, take: 20 }),
        ]);
        const total = pendingAcademies.length + pendingCoaches.length + pendingMatches.length;
        return {
          question: q,
          intent: 'PENDING_VERIFICATIONS',
          answer: `Pending approval queue: ${pendingAcademies.length} academy(s), ${pendingCoaches.length} coach(es), and ${pendingMatches.length} match result(s).`,
          count: total,
          drillDownSection: 'verification',
          drillDownLabel: 'Open Verification Queue',
          records: [
            ...pendingAcademies.map((a) => ({ kind: 'ACADEMY', id: a.id, title: a.name })),
            ...pendingCoaches.map((c) => ({ kind: 'COACH', id: c.id, title: `${c.fullName} (${c.sport})` })),
            ...pendingMatches.map((m) => ({ kind: 'MATCH', id: m.id, title: `${m.title} (${m.sport})` })),
          ],
        };
      }

      // 4. Trial funnel
      if (lower.includes('trial') || lower.includes('admission') || lower.includes('enquir') || lower.includes('funnel')) {
        const [total, approved, enrolled] = await Promise.all([
          prisma.trialRequest.count(),
          prisma.trialRequest.count({ where: { status: { in: ['APPROVED', 'TRIAL_SCHEDULED'] } } }),
          prisma.trialRequest.count({ where: { status: 'ENROLLED' } }),
        ]);
        return {
          question: q,
          intent: 'TRIAL_FUNNEL',
          answer: `Academy trial funnel: ${total} total enquiry(s) → ${approved} approved/scheduled → ${enrolled} enrolled admission(s).`,
          count: total,
          drillDownSection: 'trials',
          drillDownLabel: 'Open Trial Bookings',
          records: [
            { stage: 'ENQUIRIES', count: total },
            { stage: 'TRIALS_SCHEDULED', count: approved },
            { stage: 'ENROLLED', count: enrolled },
          ],
        };
      }

      // 5. AI usage / cost
      if (lower.includes('ai') || lower.includes('usage') || lower.includes('cost') || lower.includes('limit')) {
        const usage = await getAiUsageSummary(7);
        return {
          question: q,
          intent: 'AI_USAGE',
          answer: `Last 7 days: ${usage.totalInvocations} AI assistant call(s). Provider mode: ${usage.configuredProvider.label}.`,
          count: usage.totalInvocations,
          drillDownSection: 'audit-logs',
          drillDownLabel: 'Open Audit Logs',
          records: Object.entries(usage.byPersona).map(([persona, count]) => ({ persona, count })),
        };
      }

      // 6. Default grounded platform snapshot (never guesses!)
      const [users, athletes, tournaments, trials, openDisputes] = await Promise.all([
        prisma.user.count(),
        prisma.athleteProfile.count(),
        prisma.tournament.count(),
        prisma.trialRequest.count(),
        prisma.matchReport.count({ where: { status: 'OPEN' } }),
      ]);
      return {
        question: q,
        intent: 'PLATFORM_SNAPSHOT',
        answer: `Live platform summary: ${users} users, ${athletes} athletes, ${tournaments} tournaments, ${trials} trial enquiries, ${openDisputes} open match dispute(s). Try asking: "Which tournaments have incomplete results?", "What verifications are pending?", or "How is the trial funnel?"`,
        count: users + athletes + tournaments + trials,
        drillDownSection: 'overview',
        drillDownLabel: 'Open Command Centre',
        records: [
          { metric: 'users', count: users },
          { metric: 'athletes', count: athletes },
          { metric: 'tournaments', count: tournaments },
          { metric: 'trials', count: trials },
          { metric: 'openDisputes', count: openDisputes },
        ],
      };
    },
  });
}
