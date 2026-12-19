import { Request, Response, NextFunction } from 'express';
import { prisma, withPrismaRetry } from '../../utils/prisma.js';
import { isTestMatchRecord, dedupeMatches, shouldIncludeTestData } from '../../utils/testData.js';

export class ScoresController {
  async getLiveScores(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const status = req.query.status as string | undefined;
      const search = (req.query.search as string | undefined)?.trim();
      const date = (req.query.date as string | undefined)?.trim();
      const tournament = (req.query.tournament as string | undefined)?.trim();
      const verifiedOnly = req.query.verifiedOnly === 'true';
      const category = (req.query.category as string | undefined)?.trim();

      const where: any = {};
      if (sport && sport !== 'ALL') {
        if (sport === 'GIRLS_SPORTS' || sport === 'WOMEN') {
          where.OR = [
            { tournamentName: { contains: 'Women', mode: 'insensitive' } },
            { tournamentName: { contains: 'WPL', mode: 'insensitive' } },
            { tournamentName: { contains: 'IWL', mode: 'insensitive' } },
            { tournamentName: { contains: 'Girls', mode: 'insensitive' } },
            { team1Name: { contains: 'Women', mode: 'insensitive' } },
            { team1Name: { contains: 'Girls', mode: 'insensitive' } },
            { team2Name: { contains: 'Women', mode: 'insensitive' } },
            { team2Name: { contains: 'Girls', mode: 'insensitive' } },
          ];
        } else {
          where.sport = sport;
        }
      }
      if (status && status !== 'ALL') where.status = status;
      if (tournament) where.tournamentName = { contains: tournament, mode: 'insensitive' };
      if (search) {
        where.AND = [
          {
            OR: [
              { team1Name: { contains: search, mode: 'insensitive' } },
              { team2Name: { contains: search, mode: 'insensitive' } },
              { tournamentName: { contains: search, mode: 'insensitive' } },
              { venue: { contains: search, mode: 'insensitive' } },
            ],
          },
        ];
      }

      const scoringWhere: any = {};
      if (sport && sport !== 'ALL') {
        if (sport === 'GIRLS_SPORTS' || sport === 'WOMEN') {
          scoringWhere.OR = [
            { title: { contains: 'Women', mode: 'insensitive' } },
            { title: { contains: 'Girls', mode: 'insensitive' } },
            { competitionCategory: { contains: 'Women', mode: 'insensitive' } },
            { competitionCategory: { contains: 'Girls', mode: 'insensitive' } },
          ];
        } else {
          scoringWhere.sport = sport;
        }
      }
      if (status && status !== 'ALL') scoringWhere.status = status;
      if (verifiedOnly) scoringWhere.isVerified = true;
      if (date) scoringWhere.scheduledAt = { startsWith: date };
      if (category && category !== 'ALL') {
        scoringWhere.competitionCategory = { contains: category, mode: 'insensitive' };
      }
      if (tournament) scoringWhere.title = { contains: tournament, mode: 'insensitive' };
      if (search) {
        scoringWhere.AND = [
          {
            OR: [
              { team1Name: { contains: search, mode: 'insensitive' } },
              { team2Name: { contains: search, mode: 'insensitive' } },
              { title: { contains: search, mode: 'insensitive' } },
              { venue: { contains: search, mode: 'insensitive' } },
            ],
          },
        ];
      }

      const [scoringMatches, legacyMatches] = await withPrismaRetry(() =>
        Promise.all([
          prisma.scoringMatch.findMany({
            where: scoringWhere,
            orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
          }),
          verifiedOnly || (category && category !== 'ALL')
            ? Promise.resolve([])
            : prisma.liveMatch.findMany({
                where,
                orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
              }),
        ])
      );

      // Attach team logos/short codes where linked teams exist
      const teamIds = Array.from(
        new Set(
          scoringMatches.flatMap((m) => [m.team1Id, m.team2Id]).filter((v): v is string => Boolean(v))
        )
      );
      const linkedTeams = teamIds.length
        ? await prisma.team.findMany({
            where: { id: { in: teamIds } },
            select: { id: true, shortCode: true, logoUrl: true },
          })
        : [];
      const teamById = new Map(linkedTeams.map((t) => [t.id, t]));

      const formattedScoring = scoringMatches.map((m) => {
        const t1 = m.team1Id ? teamById.get(m.team1Id) : undefined;
        const t2 = m.team2Id ? teamById.get(m.team2Id) : undefined;
        return {
          id: m.id,
          sport: m.sport,
          format: m.format,
          competitionCategory: m.competitionCategory,
          ruleProfileType: m.ruleProfileType,
          tournamentName: m.title,
          team1Name: m.team1Name,
          team1Short: t1?.shortCode || m.team1Name.slice(0, 3).toUpperCase(),
          team1Logo: t1?.logoUrl || null,
          team1Score: m.team1ScoreDisplay,
          team2Name: m.team2Name,
          team2Short: t2?.shortCode || m.team2Name.slice(0, 3).toUpperCase(),
          team2Logo: t2?.logoUrl || null,
          team2Score: m.team2ScoreDisplay,
          status: m.status,
          statusDetail: m.resultSummary || `${m.format} • ${m.venue}`,
          winnerName: m.winnerName,
          isVerified: m.isVerified,
          venue: m.venue,
          city: m.city,
          matchTime: m.scheduledAt,
          isScoringMatch: true,
          updatedAt: m.updatedAt,
        };
      });

      // Deduplicate any legacy LiveMatch that mirrors a ScoringMatch
      const seenKeys = new Set(
        formattedScoring.map((m) => `${m.sport}|${m.team1Name}|${m.team2Name}|${m.venue}`.toLowerCase())
      );
      const uniqueLegacy = legacyMatches.filter((m) => {
        const key = `${m.sport}|${m.team1Name}|${m.team2Name}|${m.venue}`.toLowerCase();
        if (seenKeys.has(key)) return false;
        if (date && m.matchTime && !String(m.matchTime).startsWith(date)) return false;
        return true;
      });

      // Public hygiene (SG-UI-03/04): hide E2E/test fixtures unless explicitly
      // requested (?includeTest=1, e.g. staging QA), and collapse duplicate
      // fixtures so the same match never renders twice in lists/ticker.
      const includeTest = shouldIncludeTestData(req.query as Record<string, unknown>);
      const publicScoring = includeTest
        ? formattedScoring
        : formattedScoring.filter(
            (m) => !isTestMatchRecord({ title: m.tournamentName, team1Name: m.team1Name, team2Name: m.team2Name })
          );
      const publicLegacy = includeTest
        ? uniqueLegacy
        : uniqueLegacy.filter((m: any) =>
            !isTestMatchRecord({ tournamentName: m.tournamentName, team1Name: m.team1Name, team2Name: m.team2Name })
          );
      const combined = dedupeMatches([...publicScoring, ...publicLegacy] as any[]);

      res.json({
        success: true,
        data: combined,
      });
    } catch (err) {
      next(err);
    }
  }

  async getMatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const match = await prisma.liveMatch.findUnique({
        where: { id: req.params.id },
      });

      if (!match) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Match not found' },
        });
      }

      res.json({
        success: true,
        data: match,
      });
    } catch (err) {
      next(err);
    }
  }
}

