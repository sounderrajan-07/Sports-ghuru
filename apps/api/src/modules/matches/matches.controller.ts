import { Request, Response, NextFunction } from 'express';
import { MatchesService, matchStreamEmitter } from './matches.service.js';
import { suggestMatchMvp } from '../tournament-os/tournament-stats.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { confirmLineupSchema, eventCorrectionSchema, matchCreateSchema, teamCreateSchema, teamRosterUpdateSchema, updateEventCommentarySchema } from '@sports-ghuru/shared';
import { getMatchClocks, applyClockAction } from '../scoring/clock.service.js';
import { teamLeaderboardQuerySchema } from '../../utils/querySchemas.js';

const matchesService = new MatchesService();

export class MatchesController {
  async lookupPlayers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const q = (req.query.q as string) || '';
      const data = await matchesService.lookupRegisteredPlayers(q);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getTeams(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getTeams(req.query.sport as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = teamCreateSchema.parse(req.body);
      const data = await matchesService.createTeam(req.user!.userId, parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getTeamLeaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const query = teamLeaderboardQuerySchema.parse(req.query);
      const data = await matchesService.getTeamLeaderboard(query.sport, {
        format: query.format,
        ballType: query.ballType,
        region: query.region,
        season: query.season,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getTeamById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getTeamById(req.params.teamId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateTeamRoster(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = teamRosterUpdateSchema.parse(req.body);
      const data = await matchesService.updateTeamRoster(
        req.params.teamId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMatches(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getMatches({
        sport: req.query.sport as string | undefined,
        status: req.query.status as string | undefined,
        tournamentId: req.query.tournamentId as string | undefined,
        includeTest: req.query.includeTest === '1' || req.query.includeTest === 'true',
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getMatchById(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMatchHighlights(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getMatchHighlights(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async setHighlightVideo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const url = typeof req.body?.url === 'string' && req.body.url.trim() ? req.body.url : null;
      const data = await matchesService.setHighlightVideo(req.params.id, url, {
        userId: req.user!.userId,
        role: req.user!.role,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createMatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = matchCreateSchema.parse(req.body);
      const data = await matchesService.createMatch(req.user!.userId, parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateMatchStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { status, notes, reason } = req.body;
      const data = await matchesService.updateMatchStatus(
        req.params.id,
        status,
        req.user!.userId,
        req.user!.role,
        notes || reason
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async recordEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.recordEvent(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getRuleDefaults(req: Request, res: Response, next: NextFunction) {
    try {
      const data = matchesService.getRuleDefaults(
        req.params.sport,
        req.query.format as string | undefined,
        req.query.profileType as string | undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async confirmLineup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = confirmLineupSchema.parse(req.body);
      const data = await matchesService.confirmMatchLineup(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async flipToss(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.flipToss(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async recordToss(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.recordToss(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async correctEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = eventCorrectionSchema.parse(req.body);
      const data = await matchesService.correctEvent(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async undoLastEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.undoLastEvent(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body?.reason
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getVerificationQueue(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await matchesService.getVerificationQueue(status);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async verifyMatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.verifyMatch(
        req.params.id,
        {
          action: req.body?.action,
          isVerified: req.body?.isVerified,
          reason: req.body?.reason,
          notes: req.body?.notes,
        },
        req.user?.userId
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async assignOfficials(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.assignMatchOfficials(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async setScorerAccess(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.setMatchScorerAccess(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async handoverScorer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.handoverMatchScorer(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async submitReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.submitMatchReport(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async resolveReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.resolveMatchReport(
        req.params.reportId,
        req.user!.userId,
        req.body?.status || 'RESOLVED',
        req.body?.resolutionNotes
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async streamMatch(req: Request, res: Response) {
    const { id } = req.params;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onUpdate = (payload: any) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const channel = `match:${id}`;
    matchStreamEmitter.on(channel, onUpdate);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      matchStreamEmitter.off(channel, onUpdate);
    });
  }

  async updateEventCommentary(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = updateEventCommentarySchema.parse(req.body);
      const data = await matchesService.updateEventCommentary(
        req.params.id,
        req.params.eventId,
        req.user!.userId,
        req.user!.role,
        parsed
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getClocks(req: Request, res: Response, next: NextFunction) {
    try {
      const clientNowMs = req.query.clientNowMs ? Number(req.query.clientNowMs) : undefined;
      const data = await getMatchClocks(req.params.id, clientNowMs);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async controlClock(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await applyClockAction(
        req.params.id,
        { userId: req.user!.userId, role: req.user!.role },
        req.body || {}
      );
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async reportScorerIssue(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { prisma } = await import('../../utils/prisma.js');
      const { recordAuditLog } = await import('../../utils/audit.js');
      const match = await prisma.scoringMatch.findUnique({ where: { id: req.params.id } });
      if (!match) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Match not found' } });

      const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { fullName: true } });
      const summary = String(req.body?.summary || 'Scorer reported a console issue').trim().slice(0, 400);
      const attachedState = (() => { try { return JSON.parse(match.stateJson || '{}'); } catch { return {}; } })();
      const report = await prisma.matchReport.create({
        data: {
          matchId: match.id,
          reporterUserId: req.user!.userId,
          reporterName: user?.fullName || 'Scorer',
          reporterRole: req.user!.role || 'SCORER',
          reportType: 'SCORER_ISSUE',
          summary: `${summary} [v${match.stateVersion} ${match.team1ScoreDisplay}-${match.team2ScoreDisplay}]`,
          status: 'OPEN',
        },
      });
      await recordAuditLog({
        userId: req.user!.userId,
        action: 'SCORER_SUPPORT_ISSUE_REPORTED',
        resourceType: 'MatchReport',
        resourceId: report.id,
        details: {
          matchId: match.id,
          category: req.body?.category || 'CONSOLE',
          stateVersion: match.stateVersion,
          attachedState,
        },
      });
      res.status(201).json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  }

  async getMatchMvp(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await suggestMatchMvp(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateMatchOvers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.updateMatchOvers(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
