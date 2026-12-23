import { Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { recordAuditLog } from '../../utils/audit.js';
import { advanceKnockoutRoundTx, recalculateTournamentStandingsTx } from './tournament-sync.js';
import { matchStreamEmitter } from '../matches/matches.service.js';
import { buildFormatSummary, isMainAdmin, tournamentEngineService } from './tournament-engine.js';
import {
  confirmFixtureMvp,
  getTournamentLeaderboardStats,
  rebuildTournamentStats,
} from './tournament-stats.js';
import {
  fixtureMvpSchema,
  noticeExtractSchema,
  reEntryApproveSchema,
  scheduleFixturesSchema,
  shortenStageLengthSchema,
  swapFixturesSchema,
  tournamentCompleteSchema,
  tournamentFormatGenerateSchema,
  tournamentMediaCreateSchema,
  tournamentMediaModerateSchema,
  tournamentRuleSaveSchema,
  tournamentScorerAssignSchema,
  tournamentStageConfigSchema,
  tournamentTeamAddSchema,
  tournamentTeamSquadUpdateSchema,
  tournamentTeamUpdateSchema,
} from '@sports-ghuru/shared';

async function assertTournamentOwner(tournamentId: string, req: AuthenticatedRequest) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) {
    throw Object.assign(new Error('Tournament not found'), { statusCode: 404 });
  }
  const userId = req.user!.userId;
  const isAdmin = req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'SPORTS_ADMIN';
  if (!isAdmin && tournament.organizerId !== userId) {
    throw Object.assign(new Error('You do not own this tournament'), { statusCode: 403 });
  }
  return tournament;
}

export class TournamentOsController {
  // --- VENUES ---
  async getVenues(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await assertTournamentOwner(req.params.tournamentId, req);
      const venues = await prisma.tournamentVenue.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: { createdAt: 'asc' },
      });
      res.json({ success: true, data: venues });
    } catch (err) {
      next(err);
    }
  }

  async createVenue(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { name, courtOrGround, city, capacity } = req.body;
      if (!name) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Venue name required' } });
      }
      const venue = await prisma.tournamentVenue.create({
        data: {
          tournamentId: t.id,
          name,
          courtOrGround: courtOrGround || 'Main Ground',
          city: city || t.city,
          capacity: Number(capacity) || 200,
        },
      });
      res.status(201).json({ success: true, data: venue });
    } catch (err) {
      next(err);
    }
  }

  // --- OFFICIALS & SCORERS ---
  async getOfficials(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await assertTournamentOwner(req.params.tournamentId, req);
      const officials = await prisma.tournamentOfficial.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: { createdAt: 'asc' },
      });
      res.json({ success: true, data: officials });
    } catch (err) {
      next(err);
    }
  }

  async createOfficial(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { fullName, role, contactPhone, certification } = req.body;
      if (!fullName) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Official name required' } });
      }
      const official = await prisma.tournamentOfficial.create({
        data: {
          tournamentId: t.id,
          fullName,
          role: role || 'UMPIRE',
          contactPhone: contactPhone || null,
          certification: certification || null,
        },
      });
      res.status(201).json({ success: true, data: official });
    } catch (err) {
      next(err);
    }
  }

  // --- FIXTURE GENERATOR & SCHEDULER ---
  async getFixtures(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const fixtures = await prisma.tournamentFixture.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: [{ matchNumber: 'asc' }, { createdAt: 'asc' }],
      });
      res.json({ success: true, data: fixtures });
    } catch (err) {
      next(err);
    }
  }

  async generateFixtures(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { format = 'KNOCKOUT', forceRegenerate = false, customTeams } = req.body;

      const existingActive = await prisma.tournamentFixture.count({
        where: { tournamentId: t.id, status: { in: ['LIVE', 'COMPLETED'] } },
      });
      if (existingActive > 0 && !forceRegenerate) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'FIXTURES_STARTED',
            message: 'Some matches have already started or completed. Confirm forceRegenerate to rebuild fixtures.',
          },
        });
      }

      let teams: string[] = Array.isArray(customTeams)
        ? customTeams.map((s: any) => String(s).trim()).filter(Boolean)
        : [];

      if (teams.length < 2) {
        const regs = await prisma.tournamentRegistration.findMany({
          where: { tournamentId: t.id },
          orderBy: { createdAt: 'asc' },
        });
        teams = regs.map((r) => r.teamOrParticipantName);
      }

      if (teams.length < 2) {
        return res.status(400).json({
          success: false,
          error: { code: 'INSUFFICIENT_TEAMS', message: 'At least 2 registered teams/participants are required to generate fixtures' },
        });
      }

      const pairs: Array<{ roundName: string; matchNumber: number; team1Name: string; team2Name: string }> = [];
      const standingsGroups = new Map<string, string>();
      let matchNumber = 1;
      const fmtUpper = String(format || 'KNOCKOUT').toUpperCase();

      if (fmtUpper === 'ROUND_ROBIN' || fmtUpper === 'LEAGUE' || fmtUpper === 'SUPER_LEAGUE') {
        const roundLabel = fmtUpper === 'SUPER_LEAGUE' ? 'Super League' : 'League Stage';
        for (let i = 0; i < teams.length; i++) {
          standingsGroups.set(teams[i], fmtUpper === 'SUPER_LEAGUE' ? 'Super League' : 'League Table');
          for (let j = i + 1; j < teams.length; j++) {
            pairs.push({
              roundName: roundLabel,
              matchNumber: matchNumber++,
              team1Name: teams[i],
              team2Name: teams[j],
            });
          }
        }
      } else if (fmtUpper === 'GROUP_STAGE' || fmtUpper === 'GROUP_PLUS_KNOCKOUT') {
        const groupA: string[] = [];
        const groupB: string[] = [];
        teams.forEach((team, idx) => {
          if (idx % 2 === 0) {
            groupA.push(team);
            standingsGroups.set(team, 'Group A');
          } else {
            groupB.push(team);
            standingsGroups.set(team, 'Group B');
          }
        });

        for (const [grpLabel, grp] of [
          ['Group A', groupA],
          ['Group B', groupB],
        ] as Array<[string, string[]]>) {
          for (let i = 0; i < grp.length; i++) {
            for (let j = i + 1; j < grp.length; j++) {
              pairs.push({
                roundName: grpLabel,
                matchNumber: matchNumber++,
                team1Name: grp[i],
                team2Name: grp[j],
              });
            }
          }
        }

        if (fmtUpper === 'GROUP_PLUS_KNOCKOUT') {
          pairs.push({
            roundName: 'Final (Group Winners)',
            matchNumber: matchNumber++,
            team1Name: 'Winner Group A',
            team2Name: 'Winner Group B',
          });
        }
      } else if (fmtUpper === 'TWO_LEG_AGGREGATE') {
        for (let i = 0; i < teams.length; i += 2) {
          const team1Name = teams[i];
          const team2Name = teams[i + 1] || 'BYE';
          standingsGroups.set(team1Name, 'Knockout Ties');
          if (team2Name !== 'BYE') standingsGroups.set(team2Name, 'Knockout Ties');
          pairs.push({
            roundName: 'Leg 1 (Home)',
            matchNumber: matchNumber++,
            team1Name,
            team2Name,
          });
          if (team2Name !== 'BYE') {
            pairs.push({
              roundName: 'Leg 2 (Away Aggregate)',
              matchNumber: matchNumber++,
              team1Name: team2Name,
              team2Name: team1Name,
            });
          }
        }
      } else {
        const drawLabel =
          fmtUpper === 'SINGLES_DRAW'
            ? 'Singles Draw R1'
            : fmtUpper === 'DOUBLES_DRAW'
            ? 'Doubles Draw R1'
            : 'Round 1';
        for (let i = 0; i < teams.length; i += 2) {
          const team1Name = teams[i];
          const team2Name = teams[i + 1] || 'BYE';
          standingsGroups.set(team1Name, 'Bracket');
          if (team2Name !== 'BYE') standingsGroups.set(team2Name, 'Bracket');
          pairs.push({
            roundName: drawLabel,
            matchNumber: matchNumber++,
            team1Name,
            team2Name,
          });
        }
      }

      const created = await prisma.$transaction(async (tx) => {
        await tx.tournamentFixture.deleteMany({ where: { tournamentId: t.id } });
        const inserted = [];
        for (const p of pairs) {
          inserted.push(
            await tx.tournamentFixture.create({
              data: {
                tournamentId: t.id,
                roundName: p.roundName,
                matchNumber: p.matchNumber,
                team1Name: p.team1Name,
                team2Name: p.team2Name,
                status: p.team2Name === 'BYE' ? 'COMPLETED' : 'SCHEDULED',
                winnerName: p.team2Name === 'BYE' ? p.team1Name : null,
              },
            })
          );
        }

        // Seed initial standings rows grouped cleanly
        await tx.tournamentStanding.deleteMany({ where: { tournamentId: t.id } });
        for (const teamName of teams) {
          await tx.tournamentStanding.create({
            data: {
              tournamentId: t.id,
              groupName: standingsGroups.get(teamName) || 'Group A',
              teamName,
            },
          });
        }

        return inserted;
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: 'TOURNAMENT_FIXTURES_GENERATED',
        resourceType: 'Tournament',
        resourceId: t.id,
        details: { format, count: created.length },
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }

  async updateFixture(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { fixtureId } = req.params;
      const { venueId, officialId, scheduledAt, status, team1Score, team2Score, winnerName } = req.body;

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.tournamentFixture.findUnique({ where: { id: fixtureId } });
        if (!existing || existing.tournamentId !== t.id) {
          throw Object.assign(new Error('Fixture not found'), { statusCode: 404 });
        }

        const fx = await tx.tournamentFixture.update({
          where: { id: fixtureId },
          data: {
            venueId: venueId !== undefined ? venueId : existing.venueId,
            officialId: officialId !== undefined ? officialId : existing.officialId,
            scheduledAt: scheduledAt !== undefined ? scheduledAt : existing.scheduledAt,
            status: status ?? existing.status,
            team1Score: team1Score !== undefined ? team1Score : existing.team1Score,
            team2Score: team2Score !== undefined ? team2Score : existing.team2Score,
            winnerName: winnerName !== undefined ? winnerName : existing.winnerName,
          },
        });

        // Recalculate standings + advance knockout round if completed
        await recalculateTournamentStandingsTx(tx, t.id);
        await advanceKnockoutRoundTx(tx, t.id, fx.roundName);

        return fx;
      });

      await recordAuditLog({
        userId: req.user!.userId,
        action: 'TOURNAMENT_FIXTURE_UPDATED',
        resourceType: 'TournamentFixture',
        resourceId: fixtureId,
        details: { status: updated.status, winnerName: updated.winnerName },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async launchMatchForFixture(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { fixtureId } = req.params;
      const fx = await prisma.tournamentFixture.findUnique({ where: { id: fixtureId } });
      if (!fx || fx.tournamentId !== t.id) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Fixture not found' } });
      }
      if (fx.team2Name === 'BYE') {
        return res.status(400).json({ success: false, error: { code: 'BYE_FIXTURE', message: 'Cannot launch a match for a BYE fixture.' } });
      }

      if (fx.scoringMatchId) {
        const existingMatch = await prisma.scoringMatch.findUnique({ where: { id: fx.scoringMatchId } });
        if (existingMatch) {
          return res.json({ success: true, data: { fixture: fx, scoringMatch: existingMatch } });
        }
      }

      const [t1, t2, tt1, tt2, official, venue, assignedScorer] = await Promise.all([
        prisma.team.findFirst({ where: { name: { equals: fx.team1Name, mode: 'insensitive' }, sport: t.sport } }),
        prisma.team.findFirst({ where: { name: { equals: fx.team2Name, mode: 'insensitive' }, sport: t.sport } }),
        prisma.tournamentTeam.findFirst({ where: { tournamentId: t.id, nameEn: { equals: fx.team1Name, mode: 'insensitive' } } }),
        prisma.tournamentTeam.findFirst({ where: { tournamentId: t.id, nameEn: { equals: fx.team2Name, mode: 'insensitive' } } }),
        fx.officialId ? prisma.tournamentOfficial.findUnique({ where: { id: fx.officialId } }) : Promise.resolve(null),
        fx.venueId ? prisma.tournamentVenue.findUnique({ where: { id: fx.venueId } }) : Promise.resolve(null),
        prisma.tournamentScorer.findFirst({
          where: {
            tournamentId: t.id,
            status: 'ACTIVE',
            userId: { not: null },
            OR: [{ fixtureId: fx.id }, { fixtureId: null }],
          },
          orderBy: [{ fixtureId: 'desc' }, { createdAt: 'asc' }],
        }),
      ]);

      const { format, scorerUserId } = req.body || {};
      const resolvedScorerId = scorerUserId || fx.scorerUserId || assignedScorer?.userId || t.organizerId || req.user!.userId;
      const match = await prisma.$transaction(async (tx) => {
        const createdMatch = await tx.scoringMatch.create({
          data: {
            title: `${t.title}: ${fx.team1Name} vs ${fx.team2Name}`,
            sport: t.sport,
            format: format || (t.sport === 'Cricket' ? 'T20' : 'Standard'),
            venue: venue ? `${venue.name} (${venue.courtOrGround})` : t.venue,
            city: t.city,
            scheduledAt: fx.scheduledAt || new Date().toISOString().slice(0, 16),
            status: 'SCHEDULED',
            tournamentId: t.id,
            tournamentFixtureId: fx.id,
            tournamentStageId: fx.stageId || null,
            createdByUserId: t.organizerId || req.user!.userId,
            scorerUserId: resolvedScorerId,
            refereeName: official?.role === 'REFEREE' ? official.fullName : null,
            umpire1Name: official && official.role !== 'REFEREE' && official.role !== 'SCORER' ? official.fullName : null,
            scorerName: assignedScorer?.scorerName || (official?.role === 'SCORER' ? official.fullName : req.user!.fullName || null),
            team1Id: t1?.id || tt1?.teamId || null,
            team2Id: t2?.id || tt2?.teamId || null,
            team1Name: fx.team1Name,
            team2Name: fx.team2Name,
            ruleProfileType: 'COMPETITION',
          },
        });
        await tx.tournamentFixture.update({
          where: { id: fx.id },
          data: {
            scoringMatchId: createdMatch.id,
            scorerUserId: resolvedScorerId,
            ...(tt1 ? { team1TournamentTeamId: tt1.id } : {}),
            ...(tt2 ? { team2TournamentTeamId: tt2.id } : {}),
          },
        });
        return createdMatch;
      });

      const updatedFx = await prisma.tournamentFixture.findUnique({ where: { id: fx.id } });
      res.status(201).json({ success: true, data: { fixture: updatedFx, scoringMatch: match } });
    } catch (err) {
      next(err);
    }
  }

  async advanceRound(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await assertTournamentOwner(req.params.tournamentId, req);
      const { roundName } = req.body || {};
      const generated = await prisma.$transaction((tx) =>
        advanceKnockoutRoundTx(tx, t.id, roundName)
      );
      if (generated.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'ROUND_NOT_READY',
            message: 'Complete all matches in the current knockout round before advancing to the next round.',
          },
        });
      }
      res.status(201).json({ success: true, data: generated });
    } catch (err) {
      next(err);
    }
  }

  async getStandings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const standings = await prisma.tournamentStanding.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: [{ points: 'desc' }, { won: 'desc' }],
      });
      res.json({ success: true, data: standings });
    } catch (err) {
      next(err);
    }
  }

  // --- CONFIG-DRIVEN MULTI-SPORT ENGINE ENDPOINTS (PHASE 1) ---

  async getSportConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = tournamentEngineService.getSportConfiguration(req.params.sport);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getStages(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const stages = await prisma.tournamentStage.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: { orderIndex: 'asc' },
      });
      res.json({
        success: true,
        data: stages.map((s) => ({
          ...s,
          matchLength: (() => {
            try { return JSON.parse(s.matchLengthJson || '{}'); } catch { return {}; }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async upsertStages(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentStageConfigSchema.parse(req.body);
      const data = await tournamentEngineService.upsertStages(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed.stages
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getTeams(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.listTeams(
        req.params.tournamentId,
        req.user?.userId,
        req.user?.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentTeamAddSchema.parse(req.body);
      const data = await tournamentEngineService.addTeam(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentTeamUpdateSchema.parse(req.body);
      const data = await tournamentEngineService.updateTeam(
        req.params.tournamentId,
        req.params.teamEntryId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async removeTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.removeTeam(
        req.params.tournamentId,
        req.params.teamEntryId,
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getRules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await prisma.tournament.findUnique({
        where: { id: req.params.tournamentId },
        select: { id: true, organizerId: true },
      });
      if (!t) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });
      }
      const isCreatorOrAdmin = Boolean(
        req.user && (isMainAdmin(req.user.role) || t.organizerId === req.user.userId)
      );
      const rules = await prisma.tournamentRule.findMany({
        where: {
          tournamentId: t.id,
          ...(isCreatorOrAdmin ? {} : { isApproved: true }),
        },
        orderBy: [{ version: 'desc' }, { sortOrder: 'asc' }],
      });
      res.json({ success: true, data: rules });
    } catch (err) {
      next(err);
    }
  }

  async saveRules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentRuleSaveSchema.parse(req.body);
      const data = await tournamentEngineService.saveRules(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async approveNoticeRules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const ruleIds = Array.isArray(req.body?.ruleIds) ? req.body.ruleIds.map(String) : undefined;
      const data = await tournamentEngineService.approveNoticeRules(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        ruleIds
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async acknowledgeRules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.acknowledgeRules(
        req.params.tournamentId,
        req.user!.userId,
        req.body?.teamId || null
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getScorers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await prisma.tournament.findUnique({
        where: { id: req.params.tournamentId },
        select: { id: true, organizerId: true },
      });
      if (!t) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });
      }
      const isPrivileged = Boolean(
        req.user && (isMainAdmin(req.user.role) || t.organizerId === req.user.userId)
      );
      const scorers = await prisma.tournamentScorer.findMany({
        where: { tournamentId: t.id, status: { not: 'REVOKED' } },
        orderBy: { createdAt: 'asc' },
      });
      res.json({
        success: true,
        data: scorers.map((sc) => {
          const { invitedPhone, ...rest } = sc;
          return isPrivileged ? { ...rest, invitedPhone } : rest;
        }),
      });
    } catch (err) {
      next(err);
    }
  }

  async assignScorer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentScorerAssignSchema.parse(req.body);
      const data = await tournamentEngineService.assignScorer(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async revokeScorer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.revokeScorer(
        req.params.tournamentId,
        req.params.scorerId,
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getSummary(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const t = await prisma.tournament.findUnique({ where: { id: req.params.tournamentId } });
      if (!t) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });
      }
      const stages = await prisma.tournamentStage.findMany({
        where: { tournamentId: t.id },
        orderBy: { orderIndex: 'asc' },
      });
      res.json({ success: true, data: buildFormatSummary(t, stages) });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 3: FORMAT BUILDER, DRAW SWAP, SCHEDULING, SHORTENING, RE-ENTRY, NOTICE DRAFTS ---

  async generateFormatAndDraw(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentFormatGenerateSchema.parse(req.body);
      const data = await tournamentEngineService.generateDrawAndFixtures(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async swapFixtureTeams(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = swapFixturesSchema.parse(req.body);
      const data = await tournamentEngineService.swapFixtureTeams(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async scheduleFixtures(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = scheduleFixturesSchema.parse(req.body);
      const data = await tournamentEngineService.scheduleAndDetectConflicts(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async shortenStageLength(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = shortenStageLengthSchema.parse(req.body);
      const data = await tournamentEngineService.shortenStageMatchLength(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async approveReEntry(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = reEntryApproveSchema.parse(req.body);
      const data = await tournamentEngineService.approveReEntry(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async extractNoticeRules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = noticeExtractSchema.parse(req.body);
      const data = await tournamentEngineService.extractDraftRulesFromNotice(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getRuleAcks(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await assertTournamentOwner(req.params.tournamentId, req);
      const acks = await prisma.tournamentRuleAck.findMany({
        where: { tournamentId: req.params.tournamentId },
        orderBy: { acknowledgedAt: 'desc' },
      });
      res.json({ success: true, data: acks });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 4: SQUAD LOCK/REPLACE, SCORER SEARCH, ASSIGNED MATCHES & AUDIT LOGS ---

  async updateTeamSquad(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentTeamSquadUpdateSchema.parse(req.body);
      const data = await tournamentEngineService.updateTeamSquad(
        req.params.tournamentId,
        req.params.teamEntryId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async searchScorers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const q = String(req.query.q || '');
      const data = await tournamentEngineService.searchScorerCandidates(q);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyAssignedMatches(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.getMyAssignedTournamentMatches(
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getAuditLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.getTournamentAuditLogs(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async streamTournament(req: AuthenticatedRequest, res: Response) {
    const { tournamentId } = req.params;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onUpdate = (payload: any) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const channel = `tournament:${tournamentId}`;
    matchStreamEmitter.on(channel, onUpdate);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      matchStreamEmitter.off(channel, onUpdate);
    });
  }

  // --- PHASE 6: MULTI-SPORT STATS, LEADERBOARDS & MVP ---

  async getStats(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await getTournamentLeaderboardStats(req.params.tournamentId, {
        stageKey: req.query.stageKey ? String(req.query.stageKey) : undefined,
        teamName: req.query.teamName ? String(req.query.teamName) : undefined,
        metricKey: req.query.metricKey ? String(req.query.metricKey) : undefined,
        includeUnqualified: req.query.includeUnqualified === 'true',
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async rebuildStats(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await assertTournamentOwner(req.params.tournamentId, req);
      const rows = await rebuildTournamentStats(req.params.tournamentId);
      res.json({ success: true, data: { rebuiltCount: rows.length } });
    } catch (err) {
      next(err);
    }
  }

  async setFixtureMvp(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = fixtureMvpSchema.parse(req.body);
      const updated = await confirmFixtureMvp(
        req.params.tournamentId,
        req.params.fixtureId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 7: GALLERY MEMORIES, MODERATION & COMPLETION CEREMONY ---

  async listMedia(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const items = await tournamentEngineService.listTournamentMedia(
        req.params.tournamentId,
        req.user?.userId,
        req.user?.role
      );
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  }

  async addMedia(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentMediaCreateSchema.parse(req.body);
      const item = await tournamentEngineService.addTournamentMedia(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      matchStreamEmitter.emit(`tournament:${req.params.tournamentId}`, {
        type: 'MEDIA_ADDED',
        media: item,
      });
      res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async moderateMedia(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentMediaModerateSchema.parse(req.body);
      const item = await tournamentEngineService.moderateTournamentMedia(
        req.params.tournamentId,
        req.params.mediaId,
        req.user!.userId,
        req.user!.role,
        parsed.moderationStatus
      );
      matchStreamEmitter.emit(`tournament:${req.params.tournamentId}`, {
        type: 'MEDIA_MODERATED',
        media: item,
      });
      res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async deleteMedia(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentEngineService.deleteTournamentMedia(
        req.params.tournamentId,
        req.params.mediaId,
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async completeTournament(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = tournamentCompleteSchema.parse(req.body);
      const result = await tournamentEngineService.completeTournament(
        req.params.tournamentId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      matchStreamEmitter.emit(`tournament:${req.params.tournamentId}`, {
        type: 'TOURNAMENT_COMPLETED',
        celebration: result.celebration,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 7: WHATSAPP BROADCAST TO CAPTAINS (TEMPLATES, OPT-IN, SEND LOG) ---
  async getBroadcasts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const [tournament, teams, regs, logs] = await Promise.all([
        prisma.tournament.findUnique({ where: { id: tournamentId }, select: { id: true, title: true, sport: true, venue: true } }),
        prisma.tournamentTeam.findMany({ where: { tournamentId }, orderBy: { createdAt: 'asc' } }),
        prisma.tournamentRegistration.findMany({ where: { tournamentId }, orderBy: { createdAt: 'asc' } }),
        prisma.auditLog.findMany({
          where: { resourceType: 'Tournament', resourceId: tournamentId, action: { in: ['TOURNAMENT_WHATSAPP_BROADCAST', 'TOURNAMENT_CAPTAIN_OPT_IN'] } },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
      ]);
      if (!tournament) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });

      const optInOverrides = new Map<string, boolean>();
      for (const l of [...logs].reverse()) {
        if (l.action === 'TOURNAMENT_CAPTAIN_OPT_IN' && l.detailsJson) {
          try {
            const d = JSON.parse(l.detailsJson);
            if (d.targetKey) optInOverrides.set(String(d.targetKey), Boolean(d.optedIn));
          } catch { /* ignore */ }
        }
      }

      const captains = [
        ...teams.map((t) => {
          const key = `team:${t.id}`;
          return {
            key,
            teamId: t.id,
            teamName: t.nameEn,
            captainName: t.captainName || t.nameEn,
            phone: t.captainPhone || '',
            optedIn: optInOverrides.has(key) ? optInOverrides.get(key)! : Boolean(t.captainPhone),
          };
        }),
        ...regs.map((r) => {
          const key = `reg:${r.id}`;
          return {
            key,
            registrationId: r.id,
            teamName: r.teamOrParticipantName,
            captainName: r.teamOrParticipantName,
            phone: r.contactPhone || '',
            optedIn: optInOverrides.has(key) ? optInOverrides.get(key)! : Boolean(r.contactPhone),
          };
        }),
      ];

      const templates = [
        {
          id: 'SCHEDULE_UPDATE',
          label: 'Schedule & Ground Call',
          body: `[${tournament.title}] Fixtures & ground timings are updated. Please report 30 mins before your match at ${tournament.venue || 'the venue'}.`,
        },
        {
          id: 'RULE_REMINDER',
          label: 'Rules & Check-in Reminder',
          body: `[${tournament.title}] Captains: please acknowledge tournament rules and keep your QR check-in pass ready at the desk.`,
        },
        {
          id: 'ENTRY_FEE_DUE',
          label: 'Entry Fee Reminder',
          body: `[${tournament.title}] Reminder to complete your UPI entry-fee payment to confirm your slot in the draw.`,
        },
        {
          id: 'CHAMPION_ALERT',
          label: 'Memories & Certificates Ready',
          body: `[${tournament.title}] Tournament photos, certificates & verified scorecards are now live on Sports Ghuru!`,
        },
      ];

      const sendLog = logs
        .filter((l) => l.action === 'TOURNAMENT_WHATSAPP_BROADCAST')
        .map((l) => {
          let details: any = {};
          try { details = l.detailsJson ? JSON.parse(l.detailsJson) : {}; } catch { /* ignore */ }
          return {
            id: l.id,
            sentAt: l.createdAt,
            templateId: details.templateId || 'CUSTOM',
            message: details.message || '',
            recipientCount: Number(details.recipientCount || 0),
            recipients: Array.isArray(details.recipients) ? details.recipients : [],
          };
        });

      res.json({ success: true, data: { tournament, templates, captains, sendLog } });
    } catch (err) {
      next(err);
    }
  }

  async setBroadcastOptIn(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const { targetKey, optedIn } = req.body || {};
      if (!targetKey || typeof optedIn !== 'boolean') {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'targetKey and boolean optedIn are required' } });
      }
      await prisma.auditLog.create({
        data: {
          userId: req.user!.userId,
          action: 'TOURNAMENT_CAPTAIN_OPT_IN',
          resourceType: 'Tournament',
          resourceId: tournamentId,
          detailsJson: JSON.stringify({ targetKey: String(targetKey), optedIn }),
        },
      });
      res.json({ success: true, data: { targetKey: String(targetKey), optedIn } });
    } catch (err) {
      next(err);
    }
  }

  async sendBroadcast(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const { templateId, message, targetKeys } = req.body || {};
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Broadcast message is required' } });
      }

      const [teams, regs, optLogs] = await Promise.all([
        prisma.tournamentTeam.findMany({ where: { tournamentId } }),
        prisma.tournamentRegistration.findMany({ where: { tournamentId } }),
        prisma.auditLog.findMany({
          where: { resourceType: 'Tournament', resourceId: tournamentId, action: 'TOURNAMENT_CAPTAIN_OPT_IN' },
          orderBy: { createdAt: 'asc' },
        }),
      ]);

      const optMap = new Map<string, boolean>();
      for (const l of optLogs) {
        try {
          const d = JSON.parse(l.detailsJson || '{}');
          if (d.targetKey) optMap.set(String(d.targetKey), Boolean(d.optedIn));
        } catch { /* ignore */ }
      }

      const allCaptains = [
        ...teams.map((t) => ({ key: `team:${t.id}`, teamName: t.nameEn, captainName: t.captainName || t.nameEn, phone: t.captainPhone || '' })),
        ...regs.map((r) => ({ key: `reg:${r.id}`, teamName: r.teamOrParticipantName, captainName: r.teamOrParticipantName, phone: r.contactPhone || '' })),
      ];

      const allowedTargets = allCaptains.filter((c) => {
        const opted = optMap.has(c.key) ? optMap.get(c.key)! : Boolean(c.phone);
        if (!opted) return false;
        if (Array.isArray(targetKeys) && targetKeys.length > 0) return targetKeys.includes(c.key);
        return true;
      });

      const recipients = allowedTargets.map((c) => {
        const digits = c.phone.replace(/\D/g, '');
        const waNumber = digits.length === 10 ? `91${digits}` : digits;
        const whatsappUrl = waNumber ? `https://wa.me/${waNumber}?text=${encodeURIComponent(cleanMessage)}` : `https://wa.me/?text=${encodeURIComponent(cleanMessage)}`;
        return {
          key: c.key,
          teamName: c.teamName,
          captainName: c.captainName,
          phoneMasked: c.phone ? `${c.phone.slice(0, 2)}****${c.phone.slice(-2)}` : 'No phone',
          whatsappUrl,
          status: 'LOGGED',
        };
      });

      const log = await prisma.auditLog.create({
        data: {
          userId: req.user!.userId,
          action: 'TOURNAMENT_WHATSAPP_BROADCAST',
          resourceType: 'Tournament',
          resourceId: tournamentId,
          detailsJson: JSON.stringify({
            templateId: templateId || 'CUSTOM',
            message: cleanMessage,
            recipientCount: recipients.length,
            recipients,
          }),
        },
      });

      res.status(201).json({
        success: true,
        data: {
          logId: log.id,
          sentAt: log.createdAt,
          templateId: templateId || 'CUSTOM',
          message: cleanMessage,
          recipientCount: recipients.length,
          recipients,
        },
      });
    } catch (err) {
      next(err);
    }
  }
}
