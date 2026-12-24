import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

export async function draftTournamentReport(
  tournamentId: string,
  lang: AiLanguage,
  actor?: { userId?: string | null; role?: string }
) {
  const [tournament, fixtures, standings, teamsCount] = await Promise.all([
    prisma.tournament.findUnique({ where: { id: tournamentId } }),
    prisma.tournamentFixture.findMany({ where: { tournamentId }, orderBy: [{ roundName: 'asc' }, { matchNumber: 'asc' }], take: 50 }),
    prisma.tournamentStanding.findMany({ where: { tournamentId }, orderBy: [{ points: 'desc' }, { won: 'desc' }], take: 10 }),
    prisma.tournamentTeam.count({ where: { tournamentId } }),
  ]);
  if (!tournament) throw Object.assign(new Error('Tournament not found'), { statusCode: 404 });

  const completedFixtures = fixtures.filter((f) => f.status === 'COMPLETED');
  const liveFixtures = fixtures.filter((f) => f.status === 'LIVE');
  const pendingFixtures = fixtures.filter((f) => !['COMPLETED', 'LIVE'].includes(f.status));

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'TOURNAMENT_REPORTER',
    lang,
    cacheKeySeed: `treport:${tournament.id}:c${completedFixtures.length}:l${liveFixtures.length}:s${standings.length}`,
    resourceType: 'Tournament',
    resourceId: tournament.id,
    sources: [
      { type: 'Tournament', id: tournament.id, label: tournament.title },
      ...completedFixtures.slice(0, 8).map((f) => ({ type: 'TournamentFixture', id: f.id, label: `${f.team1Name} vs ${f.team2Name}` })),
    ],
    deterministicFn: () => {
      const topTeam = standings[0];
      const highlightLinesEn: string[] = [];
      const highlightLinesTa: string[] = [];

      if (completedFixtures.length === 0) {
        highlightLinesEn.push(`No completed fixtures yet (${pendingFixtures.length} scheduled, ${liveFixtures.length} live). Report reflects current fixture readiness only.`);
        highlightLinesTa.push(`இதுவரை முடிவடைந்த போட்டிகள் இல்லை (${pendingFixtures.length} திட்டமிடப்பட்டுள்ளது, ${liveFixtures.length} நேரலை).`);
      } else {
        for (const f of completedFixtures.slice(0, 5)) {
          highlightLinesEn.push(`${f.team1Name} (${f.team1Score || '—'}) vs ${f.team2Name} (${f.team2Score || '—'})${f.winnerName ? ` — Winner: ${f.winnerName}` : ''}`);
          highlightLinesTa.push(`${f.team1Name} vs ${f.team2Name}${f.winnerName ? ` — வெற்றியாளர்: ${f.winnerName}` : ''}`);
        }
      }

      const headlineEn = `${tournament.title} — ${tournament.sport} ${completedFixtures.length > 0 ? 'Tournament Round-Up' : 'Preview Report'}`;
      const headlineTa = `${tournament.title} — ${tournament.sport} தொடர் அறிக்கை`;
      const headlineTanglish = `${tournament.title} — ${tournament.sport} Update & Report`;

      const summaryEn = completedFixtures.length > 0
        ? `${completedFixtures.length} of ${fixtures.length} fixture(s) completed across ${teamsCount} team(s) at ${tournament.venue}.${topTeam ? ` Table leader: ${topTeam.teamName} (${topTeam.points} pts, ${topTeam.won}W-${topTeam.lost}L).` : ''}`
        : `${tournament.title} is underway/scheduled at ${tournament.venue} with ${teamsCount} registered team(s) and ${fixtures.length} fixture(s). No match results recorded yet.`;

      const summaryTa = completedFixtures.length > 0
        ? `${tournament.venue} மைதானத்தில் ${fixtures.length} போட்டிகளில் ${completedFixtures.length} முடிவடைந்துள்ளன.${topTeam ? ` புள்ளிகள் பட்டியல் முன்னிலை: ${topTeam.teamName} (${topTeam.points} புள்ளிகள்).` : ''}`
        : `${tournament.title} (${tournament.venue}) — ${teamsCount} அணிகள், ${fixtures.length} போட்டிகள். இன்னும் முடிவுகள் பதிவாகவில்லை.`;

      const summaryTanglish = completedFixtures.length > 0
        ? `${tournament.venue}-la ${fixtures.length} matches-la ${completedFixtures.length} mudinjiduchu.${topTeam ? ` Top team ippo ${topTeam.teamName} (${topTeam.points} pts, ${topTeam.won}W).` : ''}`
        : `${tournament.title} (${tournament.venue}) ready-aa irukku — ${teamsCount} teams, ${fixtures.length} fixtures. Innum results varala.`;

      const bodyEn = [
        summaryEn,
        '',
        'Verified Fixture Results / Status:',
        ...highlightLinesEn.map((l) => `- ${l}`),
        pendingFixtures.length > 0 ? `\nPending/Upcoming fixtures: ${pendingFixtures.length}` : '',
      ].filter(Boolean).join('\n');

      const bodyTa = [
        summaryTa,
        '',
        'சரிபார்க்கப்பட்ட போட்டி முடிவுகள்:',
        ...highlightLinesTa.map((l) => `- ${l}`),
      ].filter(Boolean).join('\n');

      return {
        tournamentId: tournament.id,
        tournamentTitle: tournament.title,
        sport: tournament.sport,
        counts: {
          teams: teamsCount,
          fixturesTotal: fixtures.length,
          completed: completedFixtures.length,
          live: liveFixtures.length,
          pending: pendingFixtures.length,
        },
        headline: lang === 'ta' ? headlineTa : lang === 'tanglish' ? headlineTanglish : headlineEn,
        summary: lang === 'ta' ? summaryTa : lang === 'tanglish' ? summaryTanglish : summaryEn,
        body: lang === 'ta' ? bodyTa : bodyEn,
        allLanguages: {
          en: { headline: headlineEn, summary: summaryEn, body: bodyEn },
          ta: { headline: headlineTa, summary: summaryTa, body: bodyTa },
          tanglish: { headline: headlineTanglish, summary: summaryTanglish, body: `${summaryTanglish}\n\n${highlightLinesEn.map((l) => `- ${l}`).join('\n')}` },
        },
        requiresEditorApproval: true,
      };
    },
  });
}

export async function submitTournamentReportToEditorial(
  userId: string,
  tournamentId: string,
  opts?: { lang?: AiLanguage; customHeadline?: string; customBody?: string }
) {
  const envelope = await draftTournamentReport(tournamentId, opts?.lang || 'en', { userId });
  const data = envelope.data;
  const title = (opts?.customHeadline || data.headline).trim();
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}-${Date.now().toString().slice(-5)}`;

  const article = await prisma.newsArticle.create({
    data: {
      title,
      titleTa: data.allLanguages.ta.headline,
      slug,
      sport: data.sport,
      category: 'TOURNAMENT_REPORT',
      summary: data.allLanguages.en.summary,
      summaryTa: data.allLanguages.ta.summary,
      content: opts?.customBody?.trim() || data.allLanguages.en.body,
      contentTa: data.allLanguages.ta.body,
      imageUrl: 'https://placehold.co/1200x630/0f172a/f59e0b?text=Tournament+Report',
      tagsJson: JSON.stringify([data.sport, 'Tournament Report', envelope.providerMode === 'EXTERNAL_LLM' ? 'AI-assisted' : 'Template Draft']),
      authorName: 'Tournament Reporter Draft (Needs Review)',
      status: 'IN_REVIEW', // Mandatory human editor approval gate
      tamilStatus: 'DRAFT',
      linkedTournamentId: tournamentId,
    },
  });

  await recordAuditLog({
    userId,
    action: 'AI_TOURNAMENT_REPORT_SUBMITTED',
    resourceType: 'NewsArticle',
    resourceId: article.id,
    details: { tournamentId, status: 'IN_REVIEW', providerMode: envelope.providerMode },
  });

  return { article, envelope };
}
