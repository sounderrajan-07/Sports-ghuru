import crypto from 'crypto';
import { prisma } from '../../utils/prisma.js';
import { createNotification, recordAuditLog } from '../../utils/audit.js';
import {
  TournamentStageKey,
  draftTamilText,
  getTournamentSportConfig,
  validateIndianMobile,
} from '@sports-ghuru/shared';

function fail(message: string, statusCode: number, code: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

export function isMainAdmin(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN';
}

export async function assertTournamentCreatorOrAdmin(
  tournamentId: string,
  userId: string,
  userRole: string
) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');

  if (!isMainAdmin(userRole) && tournament.organizerId !== userId) {
    fail(
      'Only the tournament creator or a platform admin can manage this tournament.',
      403,
      'TOURNAMENT_CREATOR_ONLY'
    );
  }
  return tournament;
}

export async function canUserScoreTournamentMatch(
  tournamentId: string | null | undefined,
  fixtureId: string | null | undefined,
  userId: string,
  userRole?: string
): Promise<boolean> {
  if (isMainAdmin(userRole)) return true;
  if (!tournamentId) return false;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { organizerId: true },
  });
  if (tournament?.organizerId === userId) return true;

  const activeAssignment = await prisma.tournamentScorer.findFirst({
    where: {
      tournamentId,
      userId,
      status: 'ACTIVE',
      OR: [
        { fixtureId: null },
        ...(fixtureId ? [{ fixtureId }] : []),
      ],
    },
  });
  return Boolean(activeAssignment);
}

/**
 * Strips private contact numbers, payment notes, draft state, and unapproved
 * extracted notice drafts from any public / unauthenticated tournament payload.
 */
export function sanitizeTournamentPublicPayload(
  raw: any,
  opts?: { isCreatorOrAdmin?: boolean; isRegisteredParticipant?: boolean }
) {
  const privileged = Boolean(opts?.isCreatorOrAdmin);
  const canSeeOrganiserPhone =
    privileged || (Boolean(raw?.showContactToRegistered) && Boolean(opts?.isRegisteredParticipant));

  const safeTeams = Array.isArray(raw?.teams)
    ? raw.teams.map((tm: any) => {
        const { captainPhone, paymentStatus, ...rest } = tm;
        return {
          ...rest,
          ...(privileged ? { captainPhone: captainPhone || null, paymentStatus } : {}),
          hasCaptainPhone: Boolean(captainPhone),
        };
      })
    : undefined;

  const safeScorers = Array.isArray(raw?.scorers)
    ? raw.scorers.map((sc: any) => {
        const { invitedPhone, ...rest } = sc;
        return {
          ...rest,
          ...(privileged ? { invitedPhone: invitedPhone || null } : {}),
        };
      })
    : undefined;

  const safeOfficials = Array.isArray(raw?.officials)
    ? raw.officials.map((ofc: any) => {
        const { contactPhone, ...rest } = ofc;
        return {
          ...rest,
          ...(privileged ? { contactPhone: contactPhone || null } : {}),
        };
      })
    : undefined;

  const safeRegistrations = Array.isArray(raw?.registrations)
    ? raw.registrations.map((reg: any) => ({
        id: reg.id,
        teamOrParticipantName: reg.teamOrParticipantName,
        category: reg.category,
        status: reg.status,
        createdAt: reg.createdAt,
        ...(privileged
          ? {
              contactPhone: reg.contactPhone,
              contactEmail: reg.contactEmail,
              paymentStatus: reg.paymentStatus,
            }
          : {}),
      }))
    : undefined;

  const safeRulesList = Array.isArray(raw?.rulesList)
    ? raw.rulesList.filter((r: any) => privileged || r.isApproved !== false)
    : undefined;

  const {
    organiserPhone,
    paymentMethodNote,
    draftJson,
    suspendedReason,
    ...publicFields
  } = raw || {};

  return {
    ...publicFields,
    ...(canSeeOrganiserPhone && organiserPhone ? { organiserPhone } : {}),
    ...(privileged
      ? {
          paymentMethodNote: paymentMethodNote || null,
          draftJson: draftJson || null,
          suspendedReason: suspendedReason || null,
        }
      : {}),
    ...(safeTeams !== undefined ? { teams: safeTeams } : {}),
    ...(safeScorers !== undefined ? { scorers: safeScorers } : {}),
    ...(safeOfficials !== undefined ? { officials: safeOfficials } : {}),
    ...(safeRegistrations !== undefined ? { registrations: safeRegistrations } : {}),
    ...(safeRulesList !== undefined ? { rulesList: safeRulesList } : {}),
  };
}

export function buildFormatSummary(tournament: {
  sport: string;
  maxParticipants?: number;
  registrationMode?: string;
  committeeDirectEntryStage?: string | null;
  reEntryEnabled?: boolean;
  reEntryFeeInr?: number;
  reEntryCutoffStage?: string | null;
}, stages: Array<{
  stageKey: string;
  name: string;
  matchLengthJson: string;
  committeeDirectEntry?: boolean;
}>): { summaryEn: string; summaryTa: string } {
  const cfg = getTournamentSportConfig(tournament.sport);
  const teamLabel =
    tournament.registrationMode === 'FIXED_TEAMS'
      ? `${tournament.maxParticipants || 16} teams`
      : 'Open registration';

  const stagePartsEn: string[] = [];
  const stagePartsTa: string[] = [];

  for (const st of stages) {
    let ml: Record<string, any> = {};
    try { ml = JSON.parse(st.matchLengthJson || '{}'); } catch {}
    let lenEn = '';
    let lenTa = '';
    if (cfg.sport === 'Cricket' && ml.oversPerInnings) {
      lenEn = `${ml.oversPerInnings} overs`;
      lenTa = `${ml.oversPerInnings} ஓவர்கள்`;
    } else if ((cfg.sport === 'Kabaddi' || cfg.sport === 'Football') && ml.minutesPerHalf) {
      lenEn = `${ml.halves || 2}x${ml.minutesPerHalf} min`;
      lenTa = `${ml.halves || 2}x${ml.minutesPerHalf} நிமிடம்`;
    } else if (cfg.sport === 'Badminton' && ml.pointsPerGame) {
      lenEn = `Bo${ml.gamesCount || 3} to ${ml.pointsPerGame}`;
      lenTa = `${ml.gamesCount || 3} ஆட்டம் (${ml.pointsPerGame} புள்ளி)`;
    } else if (cfg.sport === 'Volleyball' && ml.pointsPerSet) {
      lenEn = `Bo${ml.setsCount || 3} to ${ml.pointsPerSet}`;
      lenTa = `${ml.setsCount || 3} செட் (${ml.pointsPerSet} புள்ளி)`;
    } else if (cfg.sport === 'Basketball' && ml.minutesPerQuarter) {
      lenEn = `${ml.quarters || 4}x${ml.minutesPerQuarter} min`;
      lenTa = `${ml.quarters || 4}x${ml.minutesPerQuarter} நிமிடம்`;
    }

    const committeeNoteEn =
      st.committeeDirectEntry || tournament.committeeDirectEntryStage === st.stageKey
        ? ', committee team enters here'
        : '';
    const committeeNoteTa =
      st.committeeDirectEntry || tournament.committeeDirectEntryStage === st.stageKey
        ? ', கமிட்டி அணி நேரடி நுழைவு'
        : '';

    stagePartsEn.push(`${st.name}${lenEn ? ` (${lenEn}${committeeNoteEn})` : ''}`);
    stagePartsTa.push(`${draftTamilText(st.name)}${lenTa ? ` (${lenTa}${committeeNoteTa})` : ''}`);
  }

  let reEntryEn = '';
  let reEntryTa = '';
  if (tournament.reEntryEnabled) {
    const feeTxt = tournament.reEntryFeeInr ? `₹${tournament.reEntryFeeInr}` : 'approved fee';
    const cutoff = tournament.reEntryCutoffStage || 'Quarter-finals';
    reEntryEn = ` Losing teams may re-enter once for ${feeTxt} before ${cutoff}.`;
    reEntryTa = ` தோல்வியடைந்த அணிகள் ${draftTamilText(cutoff)} முன் ${feeTxt} செலுத்தி ஒருமுறை மீண்டும் நுழையலாம்.`;
  }

  const arrow = stagePartsEn.length ? ` → ${stagePartsEn.join(' → ')}` : '';
  const arrowTa = stagePartsTa.length ? ` → ${stagePartsTa.join(' → ')}` : '';

  return {
    summaryEn: `${teamLabel}${arrow}.${reEntryEn}`.trim(),
    summaryTa: `${draftTamilText(teamLabel)}${arrowTa}.${reEntryTa}`.trim(),
  };
}

export class TournamentEngineService {
  getSportConfiguration(sport?: string) {
    return getTournamentSportConfig(sport);
  }

  async upsertStages(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    stagesInput: Array<{
      orderIndex: number;
      stageKey: TournamentStageKey;
      name: string;
      nameTa?: string | null;
      matchLength: Record<string, any>;
      tieBreaker: string;
      committeeDirectEntry: boolean;
      reEntryAllowed: boolean;
    }>
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const cfg = getTournamentSportConfig(t.sport);

    const saved = await prisma.$transaction(async (tx) => {
      await tx.tournamentStage.deleteMany({ where: { tournamentId } });
      const rows = [];
      for (const st of stagesInput) {
        const fallbackLength = cfg.defaultStages[st.stageKey] || cfg.defaultStages.ELIMINATOR;
        const mergedLength = { ...fallbackLength, ...(st.matchLength || {}) };
        rows.push(
          await tx.tournamentStage.create({
            data: {
              tournamentId,
              orderIndex: st.orderIndex,
              stageKey: st.stageKey,
              name: st.name,
              nameTa: st.nameTa?.trim() || draftTamilText(st.name),
              matchLengthJson: JSON.stringify(mergedLength),
              tieBreaker: st.tieBreaker || cfg.defaultTieBreaker,
              committeeDirectEntry: Boolean(st.committeeDirectEntry),
              reEntryAllowed: Boolean(st.reEntryAllowed),
            },
          })
        );
      }
      return rows;
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_STAGES_UPDATED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { stageCount: saved.length },
    });

    return {
      stages: saved.map((s) => ({ ...s, matchLength: JSON.parse(s.matchLengthJson || '{}') })),
      summary: buildFormatSummary(t, saved),
    };
  }

  async listTeams(tournamentId: string, viewerUserId?: string, viewerRole?: string) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');

    const isPrivileged = Boolean(
      viewerUserId && (isMainAdmin(viewerRole) || tournament.organizerId === viewerUserId)
    );

    const teams = await prisma.tournamentTeam.findMany({
      where: { tournamentId },
      orderBy: [{ seedNumber: 'asc' }, { createdAt: 'asc' }],
    });

    const startedFixtures = await prisma.tournamentFixture.findMany({
      where: { tournamentId, status: { in: ['LIVE', 'COMPLETED'] }, team2Name: { not: 'BYE' } },
      select: { team1Name: true, team2Name: true, team1TournamentTeamId: true, team2TournamentTeamId: true },
    });

    return teams.map((tm) => {
      let squad: any[] = [];
      try { squad = JSON.parse(tm.squadSnapshotJson || '[]'); } catch {}
      const squadLocked =
        Boolean(tm.squadLockedAt) ||
        startedFixtures.some(
          (f) =>
            f.team1TournamentTeamId === tm.id ||
            f.team2TournamentTeamId === tm.id ||
            f.team1Name === tm.nameEn ||
            f.team2Name === tm.nameEn
        );
      const { captainPhone, paymentStatus, ...rest } = tm;
      return {
        ...rest,
        ...(isPrivileged ? { captainPhone: captainPhone || null, paymentStatus } : {}),
        hasCaptainPhone: Boolean(captainPhone),
        squad,
        squadLocked,
      };
    });
  }

  /**
   * Creator-only team addition. Scorers, captains, and outsiders cannot add teams
   * (enforced here on API). Validates sport squad limits, duplicate players across
   * tournament teams (warning override with audit reason), and waitlist overflow.
   */
  async addTeam(tournamentId: string, actorId: string, actorRole: string, input: any) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const cfg = getTournamentSportConfig(t.sport);

    if (input.captainPhone) {
      const mobileCheck = validateIndianMobile(input.captainPhone);
      if (!mobileCheck.valid) {
        fail(mobileCheck.error || 'Captain phone must be a valid 10-digit Indian mobile number', 400, 'INVALID_PHONE');
      }
    }

    const existingSameName = await prisma.tournamentTeam.findFirst({
      where: {
        tournamentId,
        nameEn: { equals: String(input.nameEn).trim(), mode: 'insensitive' },
        registrationStatus: { notIn: ['WITHDRAWN'] },
      },
    });
    if (existingSameName) {
      fail(`Team "${input.nameEn}" is already added to this tournament.`, 409, 'DUPLICATE_TOURNAMENT_TEAM');
    }

    let resolvedSquad: any[] = Array.isArray(input.squad) ? [...input.squad] : [];
    let inheritedLogo: string | null = input.logoUrl || null;
    let inheritedNameTa: string | null = input.nameTa?.trim() || null;

    if (input.teamId) {
      const sourceTeam = await prisma.team.findUnique({
        where: { id: input.teamId },
        include: { members: { where: { isActive: true } } },
      });
      if (!sourceTeam) fail('Selected Sports Ghuru team was not found.', 404, 'TEAM_NOT_FOUND');
      if (sourceTeam.sport.toLowerCase() !== t.sport.toLowerCase()) {
        fail(`"${sourceTeam.name}" is a ${sourceTeam.sport} team and cannot join a ${t.sport} tournament.`, 400, 'SPORT_TEAM_MISMATCH');
      }
      if (!inheritedLogo && sourceTeam.logoUrl) inheritedLogo = sourceTeam.logoUrl;
      if (!inheritedNameTa && sourceTeam.nameTa) inheritedNameTa = sourceTeam.nameTa;
      if (resolvedSquad.length === 0 && sourceTeam.members.length > 0) {
        resolvedSquad = sourceTeam.members.map((m) => ({
          playerName: m.playerName,
          athleteProfileId: m.athleteProfileId || null,
          userId: m.userId || null,
          role: m.role,
          jerseyNumber: m.jerseyNumber,
        }));
      }
    }

    const warnings: string[] = [];
    if (resolvedSquad.length > 0) {
      if (resolvedSquad.length > cfg.squadLimits.maxSquad) {
        fail(
          `${t.sport} squad exceeds maximum allowed size (${resolvedSquad.length}/${cfg.squadLimits.maxSquad}).`,
          400,
          'SQUAD_TOO_LARGE'
        );
      }
      if (resolvedSquad.length < cfg.squadLimits.minSquad) {
        warnings.push(
          `${t.sport} teams typically need at least ${cfg.squadLimits.minSquad} players before match day (${resolvedSquad.length} added).`
        );
      }

      // Prevent a player from appearing on two confirmed teams unless creator logs an override reason.
      const otherTeams = await prisma.tournamentTeam.findMany({
        where: { tournamentId, registrationStatus: 'CONFIRMED' },
        select: { id: true, nameEn: true, squadSnapshotJson: true },
      });
      const athleteIds = new Set(resolvedSquad.map((s) => s.athleteProfileId).filter(Boolean));
      const normalizedNames = new Set(
        resolvedSquad.map((s) => String(s.playerName || '').trim().toLowerCase()).filter(Boolean)
      );
      for (const ot of otherTeams) {
        let otherSquad: any[] = [];
        try { otherSquad = JSON.parse(ot.squadSnapshotJson || '[]'); } catch {}
        const dup = otherSquad.find(
          (p) =>
            (p.athleteProfileId && athleteIds.has(p.athleteProfileId)) ||
            (!p.athleteProfileId &&
              normalizedNames.has(String(p.playerName || '').trim().toLowerCase()))
        );
        if (dup && !input.overrideDuplicatePlayerReason) {
          fail(
            `Athlete "${dup.playerName}" is already registered on "${ot.nameEn}" in this tournament. Provide an override reason to allow dual registration.`,
            409,
            'DUPLICATE_PLAYER_IN_TOURNAMENT'
          );
        }
      }
    }

    const confirmedCount = await prisma.tournamentTeam.count({
      where: { tournamentId, registrationStatus: 'CONFIRMED' },
    });
    const autoWaitlist =
      t.registrationMode === 'FIXED_TEAMS' &&
      t.maxParticipants > 0 &&
      confirmedCount >= t.maxParticipants &&
      input.registrationStatus === 'CONFIRMED';

    const finalRegStatus = autoWaitlist ? 'WAITLIST' : (input.registrationStatus || 'CONFIRMED');
    const created = await prisma.tournamentTeam.create({
      data: {
        tournamentId,
        teamId: input.teamId || null,
        nameEn: String(input.nameEn).trim(),
        nameTa: inheritedNameTa || draftTamilText(input.nameEn),
        logoUrl: inheritedLogo,
        locality: input.locality || t.locality || t.city,
        jerseyColor: input.jerseyColor || null,
        captainName: input.captainName || null,
        captainPhone: input.captainPhone ? validateIndianMobile(input.captainPhone).digits : null,
        seedNumber: input.seedNumber ?? confirmedCount + 1,
        groupName: input.groupName || null,
        paymentStatus: input.paymentStatus || (t.entryFeeInr > 0 ? 'PENDING' : 'WAIVED'),
        registrationStatus: finalRegStatus,
        isCommitteeTeam: Boolean(input.isCommitteeTeam),
        squadSnapshotJson: JSON.stringify(resolvedSquad),
        createdByUserId: actorId,
      },
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_TEAM_ADDED',
      resourceType: 'TournamentTeam',
      resourceId: created.id,
      details: {
        tournamentId,
        nameEn: created.nameEn,
        registrationStatus: created.registrationStatus,
        overrideReason: input.overrideDuplicatePlayerReason || null,
      },
    });

    return {
      ...created,
      squad: resolvedSquad,
      autoWaitlisted: autoWaitlist,
      warnings,
    };
  }

  async updateTeam(
    tournamentId: string,
    teamEntryId: string,
    actorId: string,
    actorRole: string,
    input: any
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const existing = await prisma.tournamentTeam.findUnique({ where: { id: teamEntryId } });
    if (!existing || existing.tournamentId !== tournamentId) {
      fail('Tournament team not found', 404, 'NOT_FOUND');
    }

    const updated = await prisma.tournamentTeam.update({
      where: { id: teamEntryId },
      data: {
        ...(input.paymentStatus !== undefined ? { paymentStatus: input.paymentStatus } : {}),
        ...(input.registrationStatus !== undefined ? { registrationStatus: input.registrationStatus } : {}),
        ...(input.seedNumber !== undefined ? { seedNumber: input.seedNumber } : {}),
        ...(input.groupName !== undefined ? { groupName: input.groupName } : {}),
        ...(input.disqualificationPolicy !== undefined
          ? { disqualificationPolicy: input.disqualificationPolicy }
          : {}),
      },
    });

    // Edge case: team withdrawn or disqualified -> upcoming fixtures auto-award walkover to opponent
    if (
      input.registrationStatus &&
      ['WITHDRAWN', 'DISQUALIFIED'].includes(String(input.registrationStatus).toUpperCase())
    ) {
      const scheduledOpponents = await prisma.tournamentFixture.findMany({
        where: {
          tournamentId,
          status: 'SCHEDULED',
          OR: [
            { team1TournamentTeamId: existing.id },
            { team2TournamentTeamId: existing.id },
            { team1Name: existing.nameEn },
            { team2Name: existing.nameEn },
          ],
        },
      });
      for (const fx of scheduledOpponents) {
        const isTeam1 = fx.team1TournamentTeamId === existing.id || fx.team1Name === existing.nameEn;
        const winnerName = isTeam1 ? fx.team2Name : fx.team1Name;
        if (winnerName && winnerName !== 'TBD' && winnerName !== 'BYE') {
          await prisma.tournamentFixture.update({
            where: { id: fx.id },
            data: { status: 'WALKOVER', winnerName },
          });
        }
      }
      if (input.disqualificationPolicy === 'RESULTS_VOID') {
        await prisma.tournamentStanding.updateMany({
          where: { tournamentId, teamName: existing.nameEn },
          data: { points: 0, won: 0, played: 0 },
        });
      }
    }

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_TEAM_UPDATED',
      resourceType: 'TournamentTeam',
      resourceId: teamEntryId,
      details: { tournamentId, ...input },
    });

    return updated;
  }

  async removeTeam(tournamentId: string, teamEntryId: string, actorId: string, actorRole: string) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const existing = await prisma.tournamentTeam.findUnique({ where: { id: teamEntryId } });
    if (!existing || existing.tournamentId !== tournamentId) {
      fail('Tournament team not found', 404, 'NOT_FOUND');
    }

    const activeFixtures = await prisma.tournamentFixture.count({
      where: {
        tournamentId,
        status: { in: ['LIVE', 'COMPLETED'] },
        OR: [{ team1Name: existing.nameEn }, { team2Name: existing.nameEn }],
      },
    });
    if (activeFixtures > 0) {
      fail(
        'Cannot remove a team with live or completed fixtures. Mark them as WITHDRAWN or DISQUALIFIED instead.',
        409,
        'TEAM_HAS_MATCHES'
      );
    }

    await prisma.tournamentTeam.delete({ where: { id: teamEntryId } });
    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_TEAM_REMOVED',
      resourceType: 'TournamentTeam',
      resourceId: teamEntryId,
      details: { tournamentId, nameEn: existing.nameEn },
    });
    return { removed: true };
  }

  /**
   * Saves rules (checklist, custom lines, or extracted notice drafts).
   * Non-negotiable: extracted NOTICE rules MUST always be stored with isApproved = false
   * unless explicitly approved via approveNoticeRules() after creator review.
   */
  async saveRules(tournamentId: string, actorId: string, actorRole: string, input: any) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const latestRule = await prisma.tournamentRule.findFirst({
      where: { tournamentId },
      orderBy: { version: 'desc' },
    });
    const isAlreadyPublished = !['DRAFT'].includes(String(t.status || '').toUpperCase());
    const nextVersion = latestRule ? latestRule.version + (isAlreadyPublished ? 1 : 0) : 1;

    const createdRows = await prisma.$transaction(async (tx) => {
      if (!isAlreadyPublished) {
        await tx.tournamentRule.deleteMany({ where: { tournamentId, version: nextVersion } });
      }
      const out = [];
      for (const [idx, r] of (input.rules || []).entries()) {
        // Notice extractions always require explicit creator approval step
        const approvedFlag = r.source === 'NOTICE' ? false : r.isApproved !== false;
        out.push(
          await tx.tournamentRule.create({
            data: {
              tournamentId,
              source: r.source || 'CHECKLIST',
              ruleKey: r.ruleKey || null,
              textEn: r.textEn,
              textTa: r.textTa?.trim() || draftTamilText(r.textEn),
              version: nextVersion,
              isApproved: approvedFlag,
              approvedAt: approvedFlag ? new Date() : null,
              noticeAttachmentUrl: r.noticeAttachmentUrl || null,
              changeNote: input.changeNote || null,
              sortOrder: r.sortOrder ?? idx,
            },
          })
        );
      }
      return out;
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_RULES_SAVED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { version: nextVersion, count: createdRows.length, changeNote: input.changeNote || null },
    });

    return { version: nextVersion, rules: createdRows };
  }

  async approveNoticeRules(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    ruleIds?: string[]
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const where: any = { tournamentId, source: 'NOTICE', isApproved: false };
    if (Array.isArray(ruleIds) && ruleIds.length > 0) {
      where.id = { in: ruleIds };
    }
    const result = await prisma.tournamentRule.updateMany({
      where,
      data: { isApproved: true, approvedAt: new Date() },
    });
    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_NOTICE_RULES_APPROVED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { approvedCount: result.count },
    });
    return { approvedCount: result.count };
  }

  async acknowledgeRules(tournamentId: string, userId: string, teamId?: string | null) {
    const t = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!t) fail('Tournament not found', 404, 'NOT_FOUND');

    const latestApproved = await prisma.tournamentRule.findFirst({
      where: { tournamentId, isApproved: true },
      orderBy: { version: 'desc' },
    });
    const version = latestApproved?.version || 1;

    const ack = await prisma.tournamentRuleAck.upsert({
      where: { tournamentId_userId_version: { tournamentId, userId, version } },
      create: { tournamentId, teamId: teamId || null, userId, version },
      update: { acknowledgedAt: new Date(), ...(teamId ? { teamId } : {}) },
    });
    return ack;
  }

  async assignScorer(tournamentId: string, actorId: string, actorRole: string, input: any) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);

    let resolvedUserId: string | null = input.userId || null;
    let isVerified = false;
    let scorerName = String(input.scorerName || '').trim();
    let cleanPhone: string | null = null;

    if (input.invitedPhone) {
      const mobileCheck = validateIndianMobile(input.invitedPhone);
      if (!mobileCheck.valid) fail(mobileCheck.error || 'Invalid mobile number', 400, 'INVALID_PHONE');
      cleanPhone = mobileCheck.digits;
      if (!resolvedUserId) {
        const matchedUser = await prisma.user.findFirst({
          where: { phone: { endsWith: cleanPhone } },
          select: { id: true, fullName: true, isScorerVerified: true, phoneVerifiedAt: true },
        });
        if (matchedUser) {
          resolvedUserId = matchedUser.id;
          scorerName = scorerName || matchedUser.fullName;
          isVerified = Boolean(matchedUser.isScorerVerified || matchedUser.phoneVerifiedAt);
        }
      }
    }

    if (resolvedUserId) {
      const u = await prisma.user.findUnique({
        where: { id: resolvedUserId },
        select: { id: true, fullName: true, isScorerVerified: true, phoneVerifiedAt: true },
      });
      if (!u) fail('Assigned scorer user does not exist on Sports Ghuru', 404, 'USER_NOT_FOUND');
      scorerName = scorerName || u.fullName;
      isVerified = Boolean(u.isScorerVerified || u.phoneVerifiedAt);
    }

    if (input.fixtureId) {
      const fx = await prisma.tournamentFixture.findUnique({ where: { id: input.fixtureId } });
      if (!fx || fx.tournamentId !== tournamentId) {
        fail('Target fixture not found in this tournament', 404, 'FIXTURE_NOT_FOUND');
      }
    }

    const assignment = await prisma.tournamentScorer.create({
      data: {
        tournamentId,
        userId: resolvedUserId,
        scorerName: scorerName || 'Tournament Scorer',
        invitedPhone: cleanPhone,
        fixtureId: input.fixtureId || null,
        assignedByUserId: actorId,
        status: resolvedUserId ? 'ACTIVE' : 'INVITED',
        isVerifiedScorer: isVerified,
      },
    });

    // Lossless live handover: update fixture + scoringMatch scorerUserId without touching any MatchEvent
    if (resolvedUserId) {
      if (input.fixtureId) {
        await prisma.tournamentFixture.update({
          where: { id: input.fixtureId },
          data: { scorerUserId: resolvedUserId },
        });
        await prisma.scoringMatch.updateMany({
          where: { tournamentFixtureId: input.fixtureId },
          data: { scorerUserId: resolvedUserId, scorerName },
        });
      }

      await createNotification({
        userId: resolvedUserId,
        type: 'TOURNAMENT',
        title: `Scorer Duty Assigned: ${t.title}`,
        message: input.fixtureId
          ? `You are assigned to score a fixture in ${t.title}.`
          : `You are assigned as a tournament scorer for ${t.title}.`,
        linkUrl: `/tournaments/${t.slug}`,
      });
    }

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_SCORER_ASSIGNED',
      resourceType: 'TournamentScorer',
      resourceId: assignment.id,
      details: { tournamentId, userId: resolvedUserId, fixtureId: input.fixtureId || null },
    });

    return {
      ...assignment,
      inviteToken: !resolvedUserId ? `SGSC-${crypto.randomBytes(4).toString('hex').toUpperCase()}` : undefined,
    };
  }

  async revokeScorer(tournamentId: string, scorerId: string, actorId: string, actorRole: string) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const existing = await prisma.tournamentScorer.findUnique({ where: { id: scorerId } });
    if (!existing || existing.tournamentId !== tournamentId) {
      fail('Scorer assignment not found', 404, 'NOT_FOUND');
    }

    const updated = await prisma.tournamentScorer.update({
      where: { id: scorerId },
      data: { status: 'REVOKED' },
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_SCORER_REVOKED',
      resourceType: 'TournamentScorer',
      resourceId: scorerId,
      details: { tournamentId, userId: existing.userId, fixtureId: existing.fixtureId },
    });

    return updated;
  }

  /**
   * Phase 3: Complete format + draw + multi-round fixture generator.
   * Supports KNOCKOUT, LEAGUE, GROUP_PLUS_KNOCKOUT, Committee direct entry
   * (NONE / QUARTER_FINAL / SEMI_FINAL), FIXED_TEAMS vs OPEN_LIVE, RANDOM/SEEDED/MANUAL
   * draws, BYE propagation, and preserving already started (LIVE/COMPLETED) fixtures.
   */
  async generateDrawAndFixtures(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: any
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const cfg = getTournamentSportConfig(t.sport);

    const activeFixtures = await prisma.tournamentFixture.findMany({
      where: { tournamentId, status: { in: ['LIVE', 'COMPLETED'] } },
      orderBy: { matchNumber: 'asc' },
    });
    const nonByeActive = activeFixtures.filter((f) => f.team2Name !== 'BYE' && f.team1Name !== 'BYE');
    if (nonByeActive.length > 0 && !input.forceRegenerate) {
      fail(
        'Some matches have already started or completed. Confirm forceRegenerate to rebuild remaining unstarted fixtures.',
        409,
        'FIXTURES_STARTED'
      );
    }

    if (Array.isArray(input.stages) && input.stages.length > 0) {
      await this.upsertStages(tournamentId, actorId, actorRole, input.stages);
    }

    const formatType = String(input.formatType || t.competitionFormat || 'KNOCKOUT').toUpperCase();
    const regMode = String(input.registrationMode || t.registrationMode || 'FIXED_TEAMS').toUpperCase();
    const committeeStage = String(input.committeeDirectEntryStage || t.committeeDirectEntryStage || 'NONE').toUpperCase() as
      | 'NONE'
      | 'QUARTER_FINAL'
      | 'SEMI_FINAL';
    const reEntryEnabled = input.reEntryEnabled ?? t.reEntryEnabled;
    const reEntryFeeInr = Number(input.reEntryFeeInr ?? t.reEntryFeeInr ?? 0);
    const reEntryMaxPerTeam = input.reEntryMaxPerTeam ?? t.reEntryMaxPerTeam ?? 1;
    const reEntryCutoffStage = input.reEntryCutoffStage ?? t.reEntryCutoffStage ?? 'QUARTER_FINAL';
    const fixedTeamCount = input.fixedTeamCount ?? (regMode === 'FIXED_TEAMS' ? t.maxParticipants || 16 : 0);

    const updatedTournament = await prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        competitionFormat: formatType,
        registrationMode: regMode,
        maxParticipants: fixedTeamCount || t.maxParticipants,
        committeeDirectEntryStage: committeeStage === 'NONE' ? null : committeeStage,
        reEntryEnabled: Boolean(reEntryEnabled),
        reEntryFeeInr,
        reEntryMaxPerTeam: reEntryMaxPerTeam || 1,
        reEntryCutoffStage: reEntryCutoffStage || null,
      },
    });

    // Resolve participant pool: TournamentTeam (CONFIRMED) -> fallback TournamentRegistration -> customTeams
    const dbTeams = await prisma.tournamentTeam.findMany({
      where: { tournamentId, registrationStatus: 'CONFIRMED' },
      orderBy: [{ seedNumber: 'asc' }, { createdAt: 'asc' }],
    });

    let participants: DrawTeamParticipant[] = dbTeams.map((tm) => ({
      id: tm.id,
      name: tm.nameEn,
      seedNumber: tm.seedNumber,
      groupName: tm.groupName,
      isCommitteeTeam: tm.isCommitteeTeam,
    }));

    if (participants.length < 2 && Array.isArray(input.customTeams) && input.customTeams.length >= 2) {
      participants = input.customTeams
        .map((n: string, i: number) => ({
          id: null,
          name: String(n).trim(),
          seedNumber: i + 1,
          isCommitteeTeam: false,
        }))
        .filter((p: DrawTeamParticipant) => Boolean(p.name));
    }

    if (participants.length < 2) {
      const regs = await prisma.tournamentRegistration.findMany({
        where: { tournamentId, status: { notIn: ['REJECTED', 'CANCELLED'] } },
        orderBy: { createdAt: 'asc' },
      });
      participants = regs.map((r, i) => ({
        id: null,
        name: r.teamOrParticipantName,
        seedNumber: i + 1,
        isCommitteeTeam: false,
      }));
    }

    if (participants.length < 2) {
      fail('At least 2 confirmed teams or participants are required to generate the draw.', 400, 'INSUFFICIENT_TEAMS');
    }

    // Reconcile stages for linkage
    let stages = await prisma.tournamentStage.findMany({
      where: { tournamentId },
      orderBy: { orderIndex: 'asc' },
    });
    if (stages.length === 0) {
      const defaults: Array<{ key: TournamentStageKey; name: string }> =
        formatType === 'LEAGUE'
          ? [{ key: 'LEAGUE', name: 'League Stage' }, { key: 'FINAL', name: 'Final' }]
          : formatType === 'GROUP_PLUS_KNOCKOUT'
            ? [
                { key: 'GROUP', name: 'Group Stage' },
                { key: 'SEMI_FINAL', name: 'Semi-finals' },
                { key: 'FINAL', name: 'Final' },
              ]
            : [
                { key: 'ELIMINATOR', name: 'Eliminators' },
                { key: 'QUARTER_FINAL', name: 'Quarter-finals' },
                { key: 'SEMI_FINAL', name: 'Semi-finals' },
                { key: 'FINAL', name: 'Final' },
              ];
      await this.upsertStages(
        tournamentId,
        actorId,
        actorRole,
        defaults.map((d, i) => ({
          orderIndex: i + 1,
          stageKey: d.key,
          name: d.name,
          matchLength: cfg.defaultStages[d.key],
          tieBreaker: cfg.defaultTieBreaker,
          committeeDirectEntry: committeeStage === d.key,
          reEntryAllowed: Boolean(reEntryEnabled && d.key === 'ELIMINATOR'),
        }))
      );
      stages = await prisma.tournamentStage.findMany({
        where: { tournamentId },
        orderBy: { orderIndex: 'asc' },
      });
    }

    const stageByKey = new Map(stages.map((s) => [s.stageKey, s]));
    const existingMaxMatch = nonByeActive.reduce((max, f) => Math.max(max, f.matchNumber), 0);

    const plan = buildBracketPlan({
      formatType: formatType as 'KNOCKOUT' | 'LEAGUE' | 'GROUP_PLUS_KNOCKOUT',
      drawMode: (input.drawMode || 'RANDOM') as 'RANDOM' | 'SEEDED' | 'MANUAL',
      participants,
      committeeDirectEntryStage: committeeStage,
      committeeTeamName: input.committeeTeamName || undefined,
      committeeTournamentTeamId: input.committeeTournamentTeamId || undefined,
      groupCount: input.groupCount || 2,
      topAdvancePerGroup: input.topAdvancePerGroup || 1,
      startingMatchNumber: existingMaxMatch + 1,
    });

    const createdFixtures = await prisma.$transaction(async (tx) => {
      // Never delete started LIVE or non-BYE COMPLETED fixtures!
      await tx.tournamentFixture.deleteMany({
        where: {
          tournamentId,
          NOT: {
            AND: [
              { status: { in: ['LIVE', 'COMPLETED'] } },
              { team2Name: { not: 'BYE' } },
              { team1Name: { not: 'BYE' } },
            ],
          },
        },
      });

      const created: any[] = [];
      for (const pf of plan.fixtures) {
        const matchedStage = stageByKey.get(pf.stageKey);
        created.push(
          await tx.tournamentFixture.create({
            data: {
              tournamentId,
              stageId: matchedStage?.id || null,
              roundName: pf.roundName,
              matchNumber: pf.matchNumber,
              team1TournamentTeamId: pf.team1TournamentTeamId || null,
              team2TournamentTeamId: pf.team2TournamentTeamId || null,
              team1Name: pf.team1Name,
              team2Name: pf.team2Name,
              status: pf.status,
              winnerName: pf.winnerName || null,
              isCommitteeSlot: pf.isCommitteeSlot,
              isReEntrySlot: false,
            },
          })
        );
      }

      if (plan.standingsGroups.length > 0) {
        const existingStandings = await tx.tournamentStanding.count({ where: { tournamentId } });
        if (existingStandings === 0 || nonByeActive.length === 0) {
          await tx.tournamentStanding.deleteMany({ where: { tournamentId } });
          for (const st of plan.standingsGroups) {
            await tx.tournamentStanding.create({
              data: {
                tournamentId,
                groupName: st.groupName,
                teamName: st.teamName,
              },
            });
          }
        }
      }

      // Auto-disclose committee direct entry & re-entry in public rules
      await tx.tournamentRule.deleteMany({
        where: { tournamentId, ruleKey: { in: ['committee_direct_entry', 're_entry_policy'] } },
      });
      const latestRule = await tx.tournamentRule.findFirst({
        where: { tournamentId },
        orderBy: { version: 'desc' },
      });
      const ruleVersion = latestRule?.version || 1;
      if (committeeStage !== 'NONE') {
        const stageLabel = committeeStage === 'SEMI_FINAL' ? 'Semi-finals' : 'Quarter-finals';
        const txtEn = `Transparent Format Disclosure: Organising Committee team (${plan.committeeLabel}) enters directly at the ${stageLabel} stage.`;
        await tx.tournamentRule.create({
          data: {
            tournamentId,
            source: 'CHECKLIST',
            ruleKey: 'committee_direct_entry',
            textEn: txtEn,
            textTa: draftTamilText(txtEn),
            version: ruleVersion,
            isApproved: true,
            approvedAt: new Date(),
            sortOrder: 90,
          },
        });
      }
      if (Boolean(reEntryEnabled)) {
        const cutoff = reEntryCutoffStage || 'Quarter-finals';
        const feeTxt = reEntryFeeInr ? `₹${reEntryFeeInr}` : 'approved fee';
        const txtEn = `Re-entry Policy: Eliminated teams may re-enter up to ${reEntryMaxPerTeam} time(s) before ${cutoff} with ${feeTxt} fee, subject to organiser approval.`;
        await tx.tournamentRule.create({
          data: {
            tournamentId,
            source: 'CHECKLIST',
            ruleKey: 're_entry_policy',
            textEn: txtEn,
            textTa: draftTamilText(txtEn),
            version: ruleVersion,
            isApproved: true,
            approvedAt: new Date(),
            sortOrder: 91,
          },
        });
      }

      return created;
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_DRAW_GENERATED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: {
        formatType,
        drawMode: input.drawMode || 'RANDOM',
        committeeStage,
        fixtureCount: createdFixtures.length,
        feederCount: plan.meta.feederCount,
        byesCount: plan.meta.byesCount,
      },
    });

    return {
      fixtures: createdFixtures,
      meta: plan.meta,
      summary: buildFormatSummary(updatedTournament, stages),
    };
  }

  /**
   * Manual swap of two team slots between unstarted SCHEDULED fixtures.
   */
  async swapFixtureTeams(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: {
      sourceFixtureId: string;
      sourceSlot: 'home' | 'away';
      targetFixtureId: string;
      targetSlot: 'home' | 'away';
    }
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const [src, tgt] = await Promise.all([
      prisma.tournamentFixture.findUnique({ where: { id: input.sourceFixtureId } }),
      prisma.tournamentFixture.findUnique({ where: { id: input.targetFixtureId } }),
    ]);
    if (!src || src.tournamentId !== tournamentId || !tgt || tgt.tournamentId !== tournamentId) {
      fail('Both fixtures must belong to this tournament.', 404, 'FIXTURE_NOT_FOUND');
    }
    if (src.status !== 'SCHEDULED' || tgt.status !== 'SCHEDULED') {
      fail('Only SCHEDULED unstarted fixtures can be swapped.', 409, 'FIXTURE_LOCKED');
    }

    const srcName = input.sourceSlot === 'home' ? src.team1Name : src.team2Name;
    const srcTeamId = input.sourceSlot === 'home' ? src.team1TournamentTeamId : src.team2TournamentTeamId;
    const tgtName = input.targetSlot === 'home' ? tgt.team1Name : tgt.team2Name;
    const tgtTeamId = input.targetSlot === 'home' ? tgt.team1TournamentTeamId : tgt.team2TournamentTeamId;

    const result = await prisma.$transaction(async (tx) => {
      if (src.id === tgt.id) {
        return [
          await tx.tournamentFixture.update({
            where: { id: src.id },
            data: {
              team1Name: src.team2Name,
              team1TournamentTeamId: src.team2TournamentTeamId,
              team2Name: src.team1Name,
              team2TournamentTeamId: src.team1TournamentTeamId,
            },
          }),
        ];
      }

      const u1 = await tx.tournamentFixture.update({
        where: { id: src.id },
        data:
          input.sourceSlot === 'home'
            ? { team1Name: tgtName, team1TournamentTeamId: tgtTeamId }
            : { team2Name: tgtName, team2TournamentTeamId: tgtTeamId },
      });
      const u2 = await tx.tournamentFixture.update({
        where: { id: tgt.id },
        data:
          input.targetSlot === 'home'
            ? { team1Name: srcName, team1TournamentTeamId: srcTeamId }
            : { team2Name: srcName, team2TournamentTeamId: srcTeamId },
      });
      return [u1, u2];
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_FIXTURE_TEAMS_SWAPPED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: input,
    });

    return { updatedFixtures: result };
  }

  /**
   * Bulk or manual fixture scheduling + automatic team & ground overlap conflict detection.
   */
  async scheduleAndDetectConflicts(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: any
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    let updatedCount = 0;

    if (Array.isArray(input.assignments) && input.assignments.length > 0) {
      for (const a of input.assignments) {
        const fx = await prisma.tournamentFixture.findUnique({ where: { id: a.fixtureId } });
        if (!fx || fx.tournamentId !== tournamentId) continue;
        if (['LIVE', 'COMPLETED'].includes(fx.status)) continue;

        const dt = a.scheduledDate ? `${a.scheduledDate}${a.timeSlot ? ` ${a.timeSlot}` : ''}` : fx.scheduledAt;
        await prisma.tournamentFixture.update({
          where: { id: fx.id },
          data: {
            scheduledDate: a.scheduledDate !== undefined ? a.scheduledDate : fx.scheduledDate,
            scheduledTime: a.timeSlot !== undefined ? a.timeSlot : fx.scheduledTime,
            groundOrCourt: a.groundName !== undefined ? a.groundName : fx.groundOrCourt,
            venueId: a.venueId !== undefined ? a.venueId : fx.venueId,
            scheduledAt: dt,
          },
        });
        updatedCount += 1;
      }
    }

    if (input.autoSchedule) {
      const auto = input.autoSchedule;
      const targetFixtures = await prisma.tournamentFixture.findMany({
        where: {
          tournamentId,
          status: 'SCHEDULED',
          ...(Array.isArray(auto.fixtureIds) && auto.fixtureIds.length > 0
            ? { id: { in: auto.fixtureIds } }
            : {}),
        },
        orderBy: [{ matchNumber: 'asc' }],
      });

      const [startH, startM] = String(auto.startTime).split(':').map(Number);
      const startMinutes = startH * 60 + startM;
      const slotSpan = Math.max(15, Number(auto.matchDurationMin || 60) + Number(auto.gapMin ?? 15));
      const grounds: string[] = auto.grounds;
      const baseDate = new Date(`${auto.startDate}T00:00:00`);
      const maxSlotsPerDay = Math.max(1, Math.floor((Math.max(22 * 60, startMinutes + 4 * slotSpan) - startMinutes) / slotSpan));

      for (let i = 0; i < targetFixtures.length; i++) {
        const fx = targetFixtures[i];
        const groundIdx = i % grounds.length;
        const roundSlot = Math.floor(i / grounds.length);
        const dayOffset = Math.floor(roundSlot / maxSlotsPerDay);
        const slotInDay = roundSlot % maxSlotsPerDay;
        const dayStartMin = startMinutes + slotInDay * slotSpan;
        const hh = String(Math.floor(dayStartMin / 60) % 24).padStart(2, '0');
        const mm = String(dayStartMin % 60).padStart(2, '0');
        const d = new Date(baseDate.getTime() + dayOffset * 86_400_000);
        const dateStr = d.toISOString().slice(0, 10);
        const timeStr = `${hh}:${mm}`;

        await prisma.tournamentFixture.update({
          where: { id: fx.id },
          data: {
            scheduledDate: dateStr,
            scheduledTime: timeStr,
            groundOrCourt: grounds[groundIdx],
            scheduledAt: `${dateStr} ${timeStr}`,
          },
        });
        updatedCount += 1;
      }
    }

    const allFixtures = await prisma.tournamentFixture.findMany({
      where: { tournamentId },
      orderBy: [{ matchNumber: 'asc' }],
    });
    const conflicts = detectScheduleConflicts(
      allFixtures,
      Number(input.autoSchedule?.matchDurationMin || 60)
    );

    return { updatedCount, fixtures: allFixtures, conflicts };
  }

  /**
   * Mid-tournament: Shorten match length for unstarted fixtures of a stage only.
   * Requires reason; logs AuditLog; preserves LIVE/COMPLETED matches; publishes notice.
   */
  async shortenStageMatchLength(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: {
      stageId?: string | null;
      stageKey?: TournamentStageKey | null;
      matchLength: Record<string, any>;
      reason: string;
    }
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const stage = await prisma.tournamentStage.findFirst({
      where: input.stageId
        ? { id: input.stageId, tournamentId }
        : { tournamentId, stageKey: input.stageKey || 'ELIMINATOR' },
    });
    if (!stage) fail('Target tournament stage not found', 404, 'STAGE_NOT_FOUND');

    let prevLength: Record<string, any> = {};
    try { prevLength = JSON.parse(stage.matchLengthJson || '{}'); } catch {}
    const nextLength = { ...prevLength, ...(input.matchLength || {}) };

    const updatedStage = await prisma.tournamentStage.update({
      where: { id: stage.id },
      data: {
        matchLengthJson: JSON.stringify(nextLength),
        shortenedReason: input.reason.trim(),
        shortenedAt: new Date(),
        shortenedByUserId: actorId,
      },
    });

    // Apply ONLY to unstarted SCHEDULED fixtures in this stage (never touch LIVE or COMPLETED)
    const scheduledFixtures = await prisma.tournamentFixture.findMany({
      where: { tournamentId, stageId: stage.id, status: 'SCHEDULED' },
      select: { id: true, scoringMatchId: true },
    });

    await prisma.tournamentFixture.updateMany({
      where: { tournamentId, stageId: stage.id, status: 'SCHEDULED' },
      data: { shortenedReason: input.reason.trim() },
    });

    const linkedScoringIds = scheduledFixtures
      .map((f) => f.scoringMatchId)
      .filter((id): id is string => Boolean(id));

    if (linkedScoringIds.length > 0) {
      const pendingScoring = await prisma.scoringMatch.findMany({
        where: { id: { in: linkedScoringIds }, status: { in: ['SCHEDULED', 'PRE_MATCH', 'LINEUP_PENDING'] } },
      });
      for (const sm of pendingScoring) {
        let existingCfg: Record<string, any> = {};
        try { existingCfg = JSON.parse(sm.rulesConfigJson || '{}'); } catch {}
        await prisma.scoringMatch.update({
          where: { id: sm.id },
          data: {
            rulesConfigJson: JSON.stringify({
              ...existingCfg,
              ...nextLength,
              shortenedReason: input.reason.trim(),
            }),
          },
        });
      }
    }

    // Publish public notice rule so players & spectators see why stage length changed
    const latestRule = await prisma.tournamentRule.findFirst({
      where: { tournamentId },
      orderBy: { version: 'desc' },
    });
    const newVersion = (latestRule?.version || 1) + 1;
    const summaryUnit =
      nextLength.oversPerInnings
        ? `${nextLength.oversPerInnings} overs`
        : nextLength.minutesPerHalf
          ? `${nextLength.halves || 2}x${nextLength.minutesPerHalf} mins`
          : nextLength.pointsPerGame
            ? `${nextLength.pointsPerGame} pts`
            : nextLength.pointsPerSet
              ? `${nextLength.pointsPerSet} pts`
              : nextLength.minutesPerQuarter
                ? `${nextLength.quarters || 4}x${nextLength.minutesPerQuarter} mins`
                : 'updated length';

    const noticeText = `Match Length Notice (${stage.name}): Adjusted to ${summaryUnit} for upcoming matches. Reason: ${input.reason.trim()}`;
    await prisma.tournamentRule.create({
      data: {
        tournamentId,
        source: 'CUSTOM',
        ruleKey: `shortened_${stage.stageKey}_${Date.now()}`,
        textEn: noticeText,
        textTa: draftTamilText(noticeText),
        version: newVersion,
        isApproved: true,
        approvedAt: new Date(),
        changeNote: `Shortened ${stage.name}: ${input.reason.trim()}`,
        sortOrder: 0,
      },
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_STAGE_SHORTENED',
      resourceType: 'TournamentStage',
      resourceId: stage.id,
      details: {
        tournamentId,
        stageKey: stage.stageKey,
        previousLength: prevLength,
        newLength: nextLength,
        reason: input.reason.trim(),
        affectedScheduledFixtures: scheduledFixtures.length,
      },
    });

    const stages = await prisma.tournamentStage.findMany({
      where: { tournamentId },
      orderBy: { orderIndex: 'asc' },
    });

    return {
      stage: { ...updatedStage, matchLength: nextLength },
      affectedScheduledFixtures: scheduledFixtures.length,
      summary: buildFormatSummary(t, stages),
    };
  }

  /**
   * Re-entry approval: strictly creator/admin controlled. Keeps same teamId, marks
   * reEntryCount += 1, assigns an open/BYE/cut-off play-in slot with isReEntrySlot = true,
   * and records re-entry payment & audit trail separately.
   */
  async approveReEntry(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: {
      tournamentTeamId: string;
      targetFixtureId?: string | null;
      targetSlot?: 'home' | 'away' | null;
      paymentStatus?: 'PENDING' | 'PAID' | 'PARTIAL' | 'WAIVED';
      note?: string | null;
    }
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    if (!t.reEntryEnabled) {
      fail('Re-entry is not enabled for this tournament.', 400, 'RE_ENTRY_DISABLED');
    }

    const team = await prisma.tournamentTeam.findUnique({ where: { id: input.tournamentTeamId } });
    if (!team || team.tournamentId !== tournamentId) {
      fail('Tournament team not found', 404, 'TEAM_NOT_FOUND');
    }
    if (team.registrationStatus === 'DISQUALIFIED') {
      fail('Disqualified teams cannot re-enter this tournament.', 409, 'TEAM_DISQUALIFIED');
    }

    const maxAllowed = t.reEntryMaxPerTeam || 1;
    if (team.reEntryCount >= maxAllowed) {
      fail(
        `${team.nameEn} has already used its maximum ${maxAllowed} re-entry slot(s).`,
        409,
        'RE_ENTRY_LIMIT_REACHED'
      );
    }

    const cutoffStageKey = String(t.reEntryCutoffStage || 'QUARTER_FINAL');
    let fixtureUpdated: any = null;

    const cutoffFixtureIds = await prisma.tournamentStage.findMany({
      where: { tournamentId },
      orderBy: { orderIndex: 'asc' },
    });
    const cutoffStage = cutoffFixtureIds.find((s) => s.stageKey === cutoffStageKey);

    if (input.targetFixtureId) {
      const fx = await prisma.tournamentFixture.findUnique({ where: { id: input.targetFixtureId } });
      if (!fx || fx.tournamentId !== tournamentId) fail('Target fixture not found', 404, 'FIXTURE_NOT_FOUND');
      if (fx.status !== 'SCHEDULED') fail('Target fixture has already started', 409, 'FIXTURE_LOCKED');
      const slot = input.targetSlot || (fx.team2Name === 'BYE' || fx.team2Name.startsWith('Winner ') ? 'away' : 'home');
      fixtureUpdated = await prisma.tournamentFixture.update({
        where: { id: fx.id },
        data: {
          ...(slot === 'home'
            ? { team1Name: team.nameEn, team1TournamentTeamId: team.id }
            : { team2Name: team.nameEn, team2TournamentTeamId: team.id }),
          isReEntrySlot: true,
          reEntryTeamName: team.nameEn,
          status: 'SCHEDULED',
        },
      });
    } else {
      // Find any scheduled slot with open BYE / TBD in or before cutoff stage, else append a Re-entry Eliminator match
      const candidates = await prisma.tournamentFixture.findMany({
        where: { tournamentId, status: 'SCHEDULED' },
        orderBy: { matchNumber: 'asc' },
      });
      const byeOrOpen = candidates.find(
        (f) => f.team2Name === 'BYE' || f.team2Name === 'TBD' || f.team1Name === 'TBD'
      );
      if (byeOrOpen) {
        const useAway = byeOrOpen.team2Name === 'BYE' || byeOrOpen.team2Name === 'TBD';
        fixtureUpdated = await prisma.tournamentFixture.update({
          where: { id: byeOrOpen.id },
          data: {
            ...(useAway
              ? { team2Name: team.nameEn, team2TournamentTeamId: team.id }
              : { team1Name: team.nameEn, team1TournamentTeamId: team.id }),
            isReEntrySlot: true,
            reEntryTeamName: team.nameEn,
          },
        });
      } else {
        const maxNum = await prisma.tournamentFixture.aggregate({
          where: { tournamentId },
          _max: { matchNumber: true },
        });
        fixtureUpdated = await prisma.tournamentFixture.create({
          data: {
            tournamentId,
            stageId: cutoffStage?.id || null,
            roundName: `Re-entry Qualifier (Before ${cutoffStageKey.replace(/_/g, ' ')})`,
            matchNumber: (maxNum._max.matchNumber || 0) + 1,
            team1TournamentTeamId: team.id,
            team1Name: team.nameEn,
            team2Name: 'Awaiting Opponent (TBD)',
            status: 'SCHEDULED',
            isReEntrySlot: true,
            reEntryTeamName: team.nameEn,
          },
        });
      }
    }

    const updatedTeam = await prisma.tournamentTeam.update({
      where: { id: team.id },
      data: {
        reEntryCount: { increment: 1 },
        registrationStatus: 'CONFIRMED',
      },
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_RE_ENTRY_APPROVED',
      resourceType: 'TournamentTeam',
      resourceId: team.id,
      details: {
        tournamentId,
        teamName: team.nameEn,
        reEntryCount: updatedTeam.reEntryCount,
        reEntryFeeInr: t.reEntryFeeInr ?? 0,
        reEntryPaymentStatus: input.paymentStatus || 'PAID',
        fixtureId: fixtureUpdated.id,
        note: input.note || null,
      },
    });

    return {
      team: updatedTeam,
      fixture: fixtureUpdated,
      reEntryFeeInr: t.reEntryFeeInr ?? 0,
      reEntryPaymentStatus: input.paymentStatus || 'PAID',
    };
  }

  /**
   * Notice Extraction: parses uploaded/pasted tournament notice text into bilingual draft rules.
   * Non-negotiable: EVERY extracted rule starts with isApproved = false so it can NEVER
   * appear publicly without explicit creator approval via approveNoticeRules().
   */
  async extractDraftRulesFromNotice(
    tournamentId: string,
    actorId: string,
    actorRole: string,
    input: { noticeText: string; noticeAttachmentUrl?: string | null; replacePendingDrafts?: boolean }
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const clauses = parseNoticeClauses(input.noticeText);
    if (clauses.length === 0) {
      fail('No readable rule lines found in the notice text.', 400, 'EMPTY_NOTICE');
    }

    const latestRule = await prisma.tournamentRule.findFirst({
      where: { tournamentId },
      orderBy: { version: 'desc' },
    });
    const draftVersion = latestRule?.version || 1;

    const drafts = await prisma.$transaction(async (tx) => {
      if (input.replacePendingDrafts !== false) {
        await tx.tournamentRule.deleteMany({
          where: { tournamentId, source: 'NOTICE', isApproved: false },
        });
      }
      const created: any[] = [];
      for (const [idx, clause] of clauses.entries()) {
        created.push(
          await tx.tournamentRule.create({
            data: {
              tournamentId,
              source: 'NOTICE',
              ruleKey: `notice_${idx + 1}`,
              textEn: clause,
              textTa: draftTamilText(clause),
              version: draftVersion,
              isApproved: false, // STRICT GATE: creator must explicitly approve
              approvedAt: null,
              noticeAttachmentUrl: input.noticeAttachmentUrl || null,
              changeNote: 'Extracted from uploaded/pasted tournament notice (pending review)',
              sortOrder: 50 + idx,
            },
          })
        );
      }
      return created;
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_NOTICE_RULES_EXTRACTED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { count: drafts.length, title: t.title, isApproved: false },
    });

    return { draftCount: drafts.length, drafts };
  }

  /**
   * Phase 4: Creator-only squad editing with lock once team's first match starts.
   * After lock, edits require a documented replacement/injury reason logged to AuditLog.
   */
  async updateTeamSquad(
    tournamentId: string,
    teamEntryId: string,
    actorId: string,
    actorRole: string,
    input: {
      squad: any[];
      reason?: string | null;
      overrideDuplicatePlayerReason?: string | null;
    }
  ) {
    const t = await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);
    const cfg = getTournamentSportConfig(t.sport);
    const existing = await prisma.tournamentTeam.findUnique({ where: { id: teamEntryId } });
    if (!existing || existing.tournamentId !== tournamentId) {
      fail('Tournament team not found', 404, 'NOT_FOUND');
    }

    const startedCount = await prisma.tournamentFixture.count({
      where: {
        tournamentId,
        status: { in: ['LIVE', 'COMPLETED'] },
        team2Name: { not: 'BYE' },
        OR: [
          { team1TournamentTeamId: existing.id },
          { team2TournamentTeamId: existing.id },
          { team1Name: existing.nameEn },
          { team2Name: existing.nameEn },
        ],
      },
    });
    const isLocked = Boolean(existing.squadLockedAt) || startedCount > 0;
    const cleanReason = String(input.reason || '').trim();
    if (isLocked && cleanReason.length < 4) {
      fail(
        `${existing.nameEn} has already started a match. Provide a documented replacement reason (e.g. player injury replacement) to modify squad.`,
        409,
        'SQUAD_LOCKED_AFTER_START'
      );
    }

    if (input.squad.length > cfg.squadLimits.maxSquad) {
      fail(
        `${t.sport} squad exceeds maximum allowed size (${input.squad.length}/${cfg.squadLimits.maxSquad}).`,
        400,
        'SQUAD_TOO_LARGE'
      );
    }

    // Check cross-team duplicates within this tournament
    const otherTeams = await prisma.tournamentTeam.findMany({
      where: { tournamentId, registrationStatus: 'CONFIRMED', id: { not: existing.id } },
      select: { nameEn: true, squadSnapshotJson: true },
    });
    const athleteIds = new Set(input.squad.map((s) => s.athleteProfileId).filter(Boolean));
    const names = new Set(input.squad.map((s) => String(s.playerName || '').trim().toLowerCase()).filter(Boolean));
    for (const ot of otherTeams) {
      let oSquad: any[] = [];
      try { oSquad = JSON.parse(ot.squadSnapshotJson || '[]'); } catch {}
      const dup = oSquad.find(
        (p) =>
          (p.athleteProfileId && athleteIds.has(p.athleteProfileId)) ||
          (!p.athleteProfileId && names.has(String(p.playerName || '').trim().toLowerCase()))
      );
      if (dup && !input.overrideDuplicatePlayerReason) {
        fail(
          `Athlete "${dup.playerName}" is already registered on "${ot.nameEn}" in this tournament.`,
          409,
          'DUPLICATE_PLAYER_IN_TOURNAMENT'
        );
      }
    }

    const updated = await prisma.tournamentTeam.update({
      where: { id: existing.id },
      data: {
        squadSnapshotJson: JSON.stringify(input.squad),
        ...(isLocked && !existing.squadLockedAt ? { squadLockedAt: new Date() } : {}),
      },
    });

    await recordAuditLog({
      userId: actorId,
      action: 'TOURNAMENT_TEAM_SQUAD_UPDATED',
      resourceType: 'TournamentTeam',
      resourceId: existing.id,
      details: {
        tournamentId,
        teamName: existing.nameEn,
        squadCount: input.squad.length,
        postStartReplacement: isLocked,
        reason: cleanReason || null,
        overrideDuplicatePlayerReason: input.overrideDuplicatePlayerReason || null,
      },
    });

    return {
      ...updated,
      squad: input.squad,
      squadLocked: isLocked,
      warnings:
        input.squad.length > 0 && input.squad.length < cfg.squadLimits.minSquad
          ? [`Squad has ${input.squad.length}/${cfg.squadLimits.minSquad} recommended minimum players.`]
          : [],
    };
  }

  /**
   * Search registered Sports Ghuru users as scorer candidates without dumping
   * the full user directory. Requires an explicit query (min 3 characters for
   * name, exact email, or full 10-digit phone) and returns minimal masked fields.
   */
  async searchScorerCandidates(query: string) {
    const q = String(query || '').trim();
    const digitsOnly = q.replace(/\D/g, '');
    const isExactPhone = digitsOnly.length >= 10;
    const isExactEmail = q.includes('@') && q.length >= 5;
    if (!isExactPhone && !isExactEmail && q.length < 3) {
      return [];
    }

    const where: any = {
      status: 'ACTIVE',
      OR: [
        ...(isExactPhone ? [{ phone: { endsWith: digitsOnly.slice(-10) } }] : []),
        ...(isExactEmail ? [{ email: { equals: q.toLowerCase() } }] : []),
        ...(!isExactPhone && !isExactEmail ? [{ fullName: { contains: q, mode: 'insensitive' } }] : []),
      ],
    };

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        isScorerVerified: true,
        phoneVerifiedAt: true,
        phone: true,
      },
      orderBy: [{ isScorerVerified: 'desc' }, { createdAt: 'desc' }],
      take: 10,
    });

    return users.map((u) => {
      const pDigits = String(u.phone || '').replace(/\D/g, '');
      const maskedPhone = pDigits.length >= 4 ? `••••••${pDigits.slice(-4)}` : null;
      return {
        id: u.id,
        fullName: u.fullName,
        isVerified: Boolean(u.isScorerVerified || u.phoneVerifiedAt),
        isScorerVerified: Boolean(u.isScorerVerified),
        maskedPhone,
      };
    });
  }

  /**
   * Returns strictly the tournament matches assigned to this user (or all for main admin / creator).
   */
  async getMyAssignedTournamentMatches(userId: string, userRole: string) {
    if (isMainAdmin(userRole)) {
      return prisma.tournamentFixture.findMany({
        where: { team2Name: { not: 'BYE' } },
        orderBy: { updatedAt: 'desc' },
        take: 40,
      });
    }

    const [createdTournaments, activeAssignments] = await Promise.all([
      prisma.tournament.findMany({ where: { organizerId: userId }, select: { id: true, title: true, sport: true, slug: true } }),
      prisma.tournamentScorer.findMany({
        where: { userId, status: 'ACTIVE' },
        select: { tournamentId: true, fixtureId: true },
      }),
    ]);

    const tournamentWideIds = new Set<string>(createdTournaments.map((t) => t.id));
    const scopedFixtureIds = new Set<string>();
    for (const a of activeAssignments) {
      if (!a.fixtureId) tournamentWideIds.add(a.tournamentId);
      else scopedFixtureIds.add(a.fixtureId);
    }

    if (tournamentWideIds.size === 0 && scopedFixtureIds.size === 0) return [];

    const fixtures = await prisma.tournamentFixture.findMany({
      where: {
        team2Name: { not: 'BYE' },
        OR: [
          ...(tournamentWideIds.size > 0 ? [{ tournamentId: { in: Array.from(tournamentWideIds) } }] : []),
          ...(scopedFixtureIds.size > 0 ? [{ id: { in: Array.from(scopedFixtureIds) } }] : []),
        ],
      },
      orderBy: [{ status: 'asc' }, { matchNumber: 'asc' }],
    });

    const metaIds = Array.from(new Set(fixtures.map((f) => f.tournamentId)));
    const tournaments = await prisma.tournament.findMany({
      where: { id: { in: metaIds } },
      select: { id: true, title: true, sport: true, slug: true, organizerName: true },
    });
    const tMap = new Map(tournaments.map((t) => [t.id, t]));

    return fixtures.map((f) => ({
      ...f,
      tournament: tMap.get(f.tournamentId) || null,
    }));
  }

  /**
   * Creator & Main Admin audit visibility: tournament audit logs + score corrections + match reopenings.
   */
  async getTournamentAuditLogs(tournamentId: string, actorId: string, actorRole: string) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorId, actorRole);

    const [fixtures, directLogs] = await Promise.all([
      prisma.tournamentFixture.findMany({
        where: { tournamentId, scoringMatchId: { not: null } },
        select: { scoringMatchId: true, matchNumber: true, roundName: true, team1Name: true, team2Name: true },
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { resourceId: tournamentId },
            { detailsJson: { contains: tournamentId } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const matchIds = fixtures.map((f) => f.scoringMatchId).filter((x): x is string => Boolean(x));
    const corrections = matchIds.length
      ? await prisma.matchCorrection.findMany({
          where: { matchId: { in: matchIds } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      : [];

    const matchLogs = matchIds.length
      ? await prisma.auditLog.findMany({
          where: { resourceId: { in: matchIds } },
          orderBy: { createdAt: 'desc' },
          take: 60,
        })
      : [];

    return {
      auditLogs: [...directLogs, ...matchLogs]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 120),
      scoreCorrections: corrections,
    };
  }

  // --- PHASE 7: GALLERY MEDIA MODERATION & TOURNAMENT COMPLETION ---

  async listTournamentMedia(tournamentId: string, viewerUserId?: string, viewerRole?: string) {
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true, organizerId: true },
    });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');

    const isPrivileged = Boolean(
      viewerUserId && (isMainAdmin(viewerRole) || tournament.organizerId === viewerUserId)
    );

    return prisma.tournamentMedia.findMany({
      where: {
        tournamentId,
        ...(isPrivileged ? {} : { moderationStatus: 'APPROVED' }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addTournamentMedia(
    tournamentId: string,
    actorUserId: string,
    actorRole: string,
    input: { kind?: string; title?: string | null; url: string; fixtureId?: string | null }
  ) {
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true, organizerId: true, title: true },
    });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');

    const isCreatorOrAdmin = isMainAdmin(actorRole) || tournament.organizerId === actorUserId;
    if (!isCreatorOrAdmin) {
      const canScore = await canUserScoreTournamentMatch(
        tournamentId,
        input.fixtureId || null,
        actorUserId,
        actorRole
      );
      if (!canScore) {
        fail(
          'Only the tournament creator, admin, or an assigned active scorer can upload tournament memories.',
          403,
          'FORBIDDEN'
        );
      }
    }

    const moderationStatus = isCreatorOrAdmin ? 'APPROVED' : 'PENDING';
    const media = await prisma.tournamentMedia.create({
      data: {
        tournamentId,
        fixtureId: input.fixtureId || null,
        kind: input.kind || 'GALLERY',
        title: input.title ? input.title.trim() : null,
        url: input.url.trim(),
        uploadedByUserId: actorUserId,
        moderationStatus,
      },
    });

    await recordAuditLog({
      userId: actorUserId,
      action: 'TOURNAMENT_MEDIA_UPLOADED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { mediaId: media.id, moderationStatus, kind: media.kind },
    });

    return media;
  }

  async moderateTournamentMedia(
    tournamentId: string,
    mediaId: string,
    actorUserId: string,
    actorRole: string,
    moderationStatus: 'APPROVED' | 'PENDING' | 'HIDDEN'
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorUserId, actorRole);
    const existing = await prisma.tournamentMedia.findFirst({
      where: { id: mediaId, tournamentId },
    });
    if (!existing) fail('Media item not found', 404, 'NOT_FOUND');

    const updated = await prisma.tournamentMedia.update({
      where: { id: mediaId },
      data: { moderationStatus },
    });

    await recordAuditLog({
      userId: actorUserId,
      action: 'TOURNAMENT_MEDIA_MODERATED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { mediaId, moderationStatus },
    });

    return updated;
  }

  async deleteTournamentMedia(
    tournamentId: string,
    mediaId: string,
    actorUserId: string,
    actorRole: string
  ) {
    await assertTournamentCreatorOrAdmin(tournamentId, actorUserId, actorRole);
    const existing = await prisma.tournamentMedia.findFirst({
      where: { id: mediaId, tournamentId },
    });
    if (!existing) fail('Media item not found', 404, 'NOT_FOUND');

    await prisma.tournamentMedia.delete({ where: { id: mediaId } });

    await recordAuditLog({
      userId: actorUserId,
      action: 'TOURNAMENT_MEDIA_DELETED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: { mediaId },
    });

    return { id: mediaId, deleted: true };
  }

  async completeTournament(
    tournamentId: string,
    actorUserId: string,
    actorRole: string,
    input: {
      championTeamName: string;
      championTeamNameTa?: string | null;
      runnerUpTeamName?: string | null;
      finalMvpName?: string | null;
      playerOfTournament?: string | null;
      finalFixtureId?: string | null;
      awards?: Array<{ label: string; winnerName: string; prize?: string | null }>;
      wishesEn?: string | null;
      wishesTa?: string | null;
      checklist?: {
        finalResultConfirmed: boolean;
        awardsConfirmed: boolean;
        photosUploaded: boolean;
        thankYouPrepared: boolean;
      };
    }
  ) {
    const tournament = await assertTournamentCreatorOrAdmin(tournamentId, actorUserId, actorRole);

    let prizesObj: Record<string, any> = {};
    try {
      const parsed = JSON.parse(tournament.prizesJson || '{}');
      if (parsed && typeof parsed === 'object') prizesObj = parsed;
    } catch {
      prizesObj = {};
    }

    const finalFixture = input.finalFixtureId
      ? await prisma.tournamentFixture.findFirst({
          where: { id: input.finalFixtureId, tournamentId },
        })
      : await prisma.tournamentFixture.findFirst({
          where: { tournamentId, roundName: { in: ['FINAL', 'Final'] } },
          orderBy: { matchNumber: 'desc' },
        });

    const champTa =
      (input.championTeamNameTa && input.championTeamNameTa.trim()) ||
      draftTamilText(input.championTeamName);
    const titleTa = tournament.nameTa || tournament.title;

    const wishesEn =
      (input.wishesEn && input.wishesEn.trim()) ||
      `Heartiest congratulations to ${input.championTeamName} for lifting the ${tournament.title} crown!`;
    const wishesTa =
      (input.wishesTa && input.wishesTa.trim()) ||
      `${titleTa} சாம்பியன் பட்டத்தை வென்ற ${champTa} அணிக்கு மனமார்ந்த வாழ்த்துக்கள்!`;

    const awardsTextEn = (input.awards || [])
      .map((a) => `• ${a.label}: ${a.winnerName}${a.prize ? ` (${a.prize})` : ''}`)
      .join('\n');

    const thankYouWhatsappEn = [
      `🏆 *${tournament.title} — TOURNAMENT COMPLETED*`,
      `🥇 Champion: *${input.championTeamName}*`,
      input.runnerUpTeamName ? `🥈 Runner-Up: ${input.runnerUpTeamName}` : '',
      input.finalMvpName ? `⭐ Final MVP: ${input.finalMvpName}` : '',
      input.playerOfTournament ? `🎖️ Player of the Tournament: ${input.playerOfTournament}` : '',
      awardsTextEn,
      '',
      wishesEn,
      `Thank you to all participating teams, players, umpires, scorers, sponsors, and supporters for making this event memorable on Sports Ghuru!`,
    ]
      .filter(Boolean)
      .join('\n');

    const thankYouWhatsappTa = [
      `🏆 *${titleTa} — போட்டி நிறைவு & சாம்பியன் வாழ்த்துக்கள்*`,
      `🥇 சாம்பியன்: *${champTa}*`,
      input.runnerUpTeamName ? `🥈 இரண்டாம் இடம்: ${input.runnerUpTeamName}` : '',
      input.finalMvpName ? `⭐ இறுதிப் போட்டி நாயகன்: ${input.finalMvpName}` : '',
      input.playerOfTournament ? `🎖️ தொடர் நாயகன்: ${input.playerOfTournament}` : '',
      '',
      wishesTa,
      `பங்கேற்ற அனைத்து அணிகள், வீரர்கள், நடுவர்கள், ஸ்கோரர்கள் மற்றும் ரசிகர்களுக்கு Sports Ghuru சார்பில் மனமார்ந்த நன்றி!`,
    ]
      .filter(Boolean)
      .join('\n');

    const celebration = {
      championTeamName: input.championTeamName.trim(),
      championTeamNameTa: champTa,
      runnerUpTeamName: input.runnerUpTeamName?.trim() || null,
      finalMvpName: input.finalMvpName?.trim() || finalFixture?.mvpPlayerName || null,
      playerOfTournament: input.playerOfTournament?.trim() || null,
      finalFixtureId: finalFixture?.id || null,
      awards: input.awards || [],
      wishesEn,
      wishesTa,
      thankYouWhatsappEn,
      thankYouWhatsappTa,
      checklist: input.checklist || {
        finalResultConfirmed: true,
        awardsConfirmed: true,
        photosUploaded: true,
        thankYouPrepared: true,
      },
      completedAt: new Date().toISOString(),
      completedByUserId: actorUserId,
    };

    prizesObj.celebration = celebration;

    const updated = await prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        status: 'COMPLETED',
        prizesJson: JSON.stringify(prizesObj),
      },
    });

    await recordAuditLog({
      userId: actorUserId,
      action: 'TOURNAMENT_COMPLETED',
      resourceType: 'Tournament',
      resourceId: tournamentId,
      details: {
        championTeamName: celebration.championTeamName,
        runnerUpTeamName: celebration.runnerUpTeamName,
        finalMvpName: celebration.finalMvpName,
        playerOfTournament: celebration.playerOfTournament,
      },
    });

    return {
      tournament: updated,
      celebration,
    };
  }
}

export interface DrawTeamParticipant {
  id: string | null;
  name: string;
  seedNumber?: number | null;
  groupName?: string | null;
  isCommitteeTeam?: boolean;
}

export interface PlannedFixture {
  stageKey: TournamentStageKey;
  roundName: string;
  matchNumber: number;
  team1Name: string;
  team2Name: string;
  team1TournamentTeamId?: string | null;
  team2TournamentTeamId?: string | null;
  status: 'SCHEDULED' | 'COMPLETED';
  winnerName?: string | null;
  isCommitteeSlot: boolean;
}

function stageKeyForRoundsRemaining(roundsFromFinal: number): { key: TournamentStageKey; name: string } {
  if (roundsFromFinal === 0) return { key: 'FINAL', name: 'Final' };
  if (roundsFromFinal === 1) return { key: 'SEMI_FINAL', name: 'Semi-finals' };
  if (roundsFromFinal === 2) return { key: 'QUARTER_FINAL', name: 'Quarter-finals' };
  return { key: 'ELIMINATOR', name: roundsFromFinal === 3 ? 'Pre-Quarter Finals' : 'Eliminators' };
}

/**
 * Pure multi-sport bracket/draw planner. Handles arbitrary N >= 2, Committee direct
 * entry at SEMI_FINAL or QUARTER_FINAL with exact power-of-2 tree math, BYEs, and groups.
 */
export function buildBracketPlan(params: {
  formatType: 'KNOCKOUT' | 'LEAGUE' | 'GROUP_PLUS_KNOCKOUT';
  drawMode: 'RANDOM' | 'SEEDED' | 'MANUAL';
  participants: DrawTeamParticipant[];
  committeeDirectEntryStage: 'NONE' | 'QUARTER_FINAL' | 'SEMI_FINAL';
  committeeTeamName?: string;
  committeeTournamentTeamId?: string;
  groupCount?: number;
  topAdvancePerGroup?: number;
  startingMatchNumber?: number;
}) {
  let matchNumber = params.startingMatchNumber || 1;
  const fixtures: PlannedFixture[] = [];
  const standingsGroups: Array<{ groupName: string; teamName: string }> = [];

  const committeeMember =
    params.participants.find((p) => p.id && p.id === params.committeeTournamentTeamId) ||
    params.participants.find((p) => p.isCommitteeTeam);
  const committeeLabel = committeeMember?.name || params.committeeTeamName || 'Committee Team (Direct Entry)';
  const committeeId = committeeMember?.id || params.committeeTournamentTeamId || null;

  let feeders = params.participants.filter((p) => !committeeMember || p.id !== committeeMember.id || p.name !== committeeMember.name);
  if (params.committeeDirectEntryStage === 'NONE') {
    feeders = [...params.participants];
  }

  if (params.drawMode === 'SEEDED') {
    feeders = [...feeders].sort((a, b) => (a.seedNumber ?? 999) - (b.seedNumber ?? 999));
  } else if (params.drawMode === 'RANDOM') {
    feeders = [...feeders];
    for (let i = feeders.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [feeders[i], feeders[j]] = [feeders[j], feeders[i]];
    }
  }

  if (params.formatType === 'LEAGUE') {
    for (let i = 0; i < feeders.length; i++) {
      standingsGroups.push({ groupName: 'League Table', teamName: feeders[i].name });
      for (let j = i + 1; j < feeders.length; j++) {
        fixtures.push({
          stageKey: 'LEAGUE',
          roundName: 'League Stage',
          matchNumber: matchNumber++,
          team1Name: feeders[i].name,
          team2Name: feeders[j].name,
          team1TournamentTeamId: feeders[i].id,
          team2TournamentTeamId: feeders[j].id,
          status: 'SCHEDULED',
          isCommitteeSlot: false,
        });
      }
    }
    return {
      fixtures,
      standingsGroups,
      committeeLabel,
      meta: { feederCount: feeders.length, byesCount: 0, totalMatches: fixtures.length, rounds: 1 },
    };
  }

  if (params.formatType === 'GROUP_PLUS_KNOCKOUT') {
    const gCount = Math.max(2, Math.min(params.groupCount || 2, Math.floor(feeders.length / 2) || 2));
    const groups: DrawTeamParticipant[][] = Array.from({ length: gCount }, () => []);
    feeders.forEach((team, idx) => {
      const gIdx = params.drawMode === 'SEEDED' && Math.floor(idx / gCount) % 2 === 1
        ? gCount - 1 - (idx % gCount)
        : idx % gCount;
      groups[gIdx].push(team);
    });

    const groupLetters = 'ABCDEFGH';
    groups.forEach((grp, gIdx) => {
      const gLabel = `Group ${groupLetters[gIdx] || gIdx + 1}`;
      grp.forEach((tm) => standingsGroups.push({ groupName: gLabel, teamName: tm.name }));
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          fixtures.push({
            stageKey: 'GROUP',
            roundName: gLabel,
            matchNumber: matchNumber++,
            team1Name: grp[i].name,
            team2Name: grp[j].name,
            team1TournamentTeamId: grp[i].id,
            team2TournamentTeamId: grp[j].id,
            status: 'SCHEDULED',
            isCommitteeSlot: false,
          });
        }
      }
    });

    const topN = Math.max(1, params.topAdvancePerGroup || 1);
    const koQualifiers: DrawTeamParticipant[] = [];
    // Cross-order across groups so same-group teams do not meet in first knockout round
    for (let r = 1; r <= topN; r++) {
      groups.forEach((_, gIdx) => {
        const targetGroupIdx = r % 2 === 0 ? groups.length - 1 - gIdx : gIdx;
        const gLabel = `Group ${groupLetters[targetGroupIdx]}`;
        koQualifiers.push({
          id: null,
          name: `${r === 1 ? 'Winner' : `Runner-up ${r}`} ${gLabel}`,
        });
      });
    }

    const koPlan = buildKnockoutTree(koQualifiers, params.committeeDirectEntryStage, committeeLabel, committeeId, matchNumber);
    fixtures.push(...koPlan.fixtures);
    return {
      fixtures,
      standingsGroups,
      committeeLabel,
      meta: {
        feederCount: feeders.length,
        byesCount: koPlan.byesCount,
        totalMatches: fixtures.length,
        rounds: koPlan.rounds + 1,
      },
    };
  }

  const koPlan = buildKnockoutTree(feeders, params.committeeDirectEntryStage, committeeLabel, committeeId, matchNumber);
  return {
    fixtures: koPlan.fixtures,
    standingsGroups: [],
    committeeLabel,
    meta: {
      feederCount: feeders.length,
      byesCount: koPlan.byesCount,
      totalMatches: koPlan.fixtures.length,
      rounds: koPlan.rounds,
    },
  };
}

interface TreeNode {
  roundsFromFinal: number;
  label?: string;
  teamId?: string | null;
  isCommitteeSlot?: boolean;
  left?: TreeNode;
  right?: TreeNode;
  matchNumber?: number;
  resolvedTeamName?: string | null;
  resolvedTeamId?: string | null;
}

function buildKnockoutTree(
  feeders: DrawTeamParticipant[],
  committeeStage: 'NONE' | 'QUARTER_FINAL' | 'SEMI_FINAL',
  committeeLabel: string,
  committeeId: string | null,
  startMatchNumber: number
) {
  const N = Math.max(1, feeders.length);
  let committeeReserveLeaves: TreeNode[] = [];
  let root: TreeNode;

  if (committeeStage === 'SEMI_FINAL') {
    const sf1: TreeNode = { roundsFromFinal: 1, left: { roundsFromFinal: 2 }, right: { roundsFromFinal: 2 } };
    const sf2: TreeNode = {
      roundsFromFinal: 1,
      left: { roundsFromFinal: 2 },
      right: { roundsFromFinal: 1, label: committeeLabel, teamId: committeeId, isCommitteeSlot: true },
    };
    root = { roundsFromFinal: 0, left: sf1, right: sf2 };
    committeeReserveLeaves = [sf1.left!, sf1.right!, sf2.left!];
  } else if (committeeStage === 'QUARTER_FINAL') {
    const qf1: TreeNode = { roundsFromFinal: 2 };
    const qf2: TreeNode = { roundsFromFinal: 2 };
    const qf3: TreeNode = { roundsFromFinal: 2 };
    const qf4Left: TreeNode = { roundsFromFinal: 3 };
    const sf1: TreeNode = {
      roundsFromFinal: 1,
      left: { roundsFromFinal: 2, left: { roundsFromFinal: 3 }, right: { roundsFromFinal: 3 } },
      right: { roundsFromFinal: 2, left: { roundsFromFinal: 3 }, right: { roundsFromFinal: 3 } },
    };
    const sf2: TreeNode = {
      roundsFromFinal: 1,
      left: { roundsFromFinal: 2, left: { roundsFromFinal: 3 }, right: { roundsFromFinal: 3 } },
      right: {
        roundsFromFinal: 2,
        left: qf4Left,
        right: { roundsFromFinal: 2, label: committeeLabel, teamId: committeeId, isCommitteeSlot: true },
      },
    };
    void qf1; void qf2; void qf3;
    root = { roundsFromFinal: 0, left: sf1, right: sf2 };
    committeeReserveLeaves = [
      sf1.left!.left!, sf1.left!.right!,
      sf1.right!.left!, sf1.right!.right!,
      sf2.left!.left!, sf2.left!.right!,
      qf4Left,
    ];
  } else {
    root = { roundsFromFinal: 0 };
    committeeReserveLeaves = [root];
  }

  // Expand all non-committee frontier leaves uniformly until leaf count >= N
  let leaves = committeeReserveLeaves;
  while (leaves.length < N) {
    const nextLeaves: TreeNode[] = [];
    for (const leaf of leaves) {
      const nextDepth = leaf.roundsFromFinal + 1;
      leaf.left = { roundsFromFinal: nextDepth };
      leaf.right = { roundsFromFinal: nextDepth };
      nextLeaves.push(leaf.left, leaf.right);
    }
    leaves = nextLeaves;
  }

  // Collect parent pairs of leaves (first-round matches) cleanly and assign N feeders + BYEs
  const byesNeeded = leaves.length - N;
  const leafAssignments = new Array<DrawTeamParticipant | null>(leaves.length).fill(null);
  if (leaves.length === 1) {
    leafAssignments[0] = feeders[0] || { id: null, name: 'TBD' };
  } else {
    // Place first team in every match pair, then spread remaining teams avoiding BYE-vs-BYE pairs
    const pairStarts: number[] = [];
    for (let i = 0; i < leaves.length; i += 2) pairStarts.push(i);
    let idx = 0;
    for (const start of pairStarts) {
      if (idx < N) leafAssignments[start] = feeders[idx++];
    }
    // Distribute remaining feeders from bottom or evenly across second slots so seeds keep BYEs
    const secondSlots = pairStarts
      .map((s) => s + 1)
      .filter((pos) => pos < leaves.length)
      .reverse();
    for (const pos of secondSlots) {
      if (idx < N) leafAssignments[pos] = feeders[idx++];
    }
  }

  leaves.forEach((leaf, i) => {
    const assigned = leafAssignments[i];
    leaf.label = assigned ? assigned.name : 'BYE';
    leaf.teamId = assigned?.id || null;
    leaf.isCommitteeSlot = false;
  });

  // Traverse bottom-up by depth to emit PlannedFixtures in chronological round order
  const internalNodes: TreeNode[] = [];
  const collectInternal = (node: TreeNode) => {
    if (node.left && node.right) {
      internalNodes.push(node);
      collectInternal(node.left);
      collectInternal(node.right);
    }
  };
  collectInternal(root);
  internalNodes.sort((a, b) => b.roundsFromFinal - a.roundsFromFinal);

  const maxDepth = internalNodes[0]?.roundsFromFinal ?? 0;
  let matchNum = startMatchNumber;
  const out: PlannedFixture[] = [];

  for (const node of internalNodes) {
    const left = node.left!;
    const right = node.right!;
    const stageInfo = stageKeyForRoundsRemaining(node.roundsFromFinal);

    const t1Name =
      left.resolvedTeamName ||
      left.label ||
      (left.matchNumber ? `Winner M${left.matchNumber}` : 'TBD');
    const t1Id = left.resolvedTeamId ?? (left.label && left.label !== 'BYE' ? left.teamId || null : null);

    const t2Name =
      right.resolvedTeamName ||
      right.label ||
      (right.matchNumber ? `Winner M${right.matchNumber}` : 'TBD');
    const t2Id = right.resolvedTeamId ?? (right.label && right.label !== 'BYE' ? right.teamId || null : null);

    const isByeMatch = t1Name === 'BYE' || t2Name === 'BYE';
    const winnerIfBye = t1Name === 'BYE' ? t2Name : t2Name === 'BYE' ? t1Name : null;
    const winnerIdIfBye = t1Name === 'BYE' ? t2Id : t2Name === 'BYE' ? t1Id : null;

    if (isByeMatch && winnerIfBye && winnerIfBye !== 'BYE') {
      node.resolvedTeamName = winnerIfBye;
      node.resolvedTeamId = winnerIdIfBye;
    }

    node.matchNumber = matchNum;
    out.push({
      stageKey: stageInfo.key,
      roundName: stageInfo.name,
      matchNumber: matchNum,
      team1Name: t1Name,
      team2Name: t2Name,
      team1TournamentTeamId: t1Id,
      team2TournamentTeamId: t2Id,
      status: isByeMatch ? 'COMPLETED' : 'SCHEDULED',
      winnerName: isByeMatch ? winnerIfBye : null,
      isCommitteeSlot: Boolean(left.isCommitteeSlot || right.isCommitteeSlot),
    });
    matchNum += 1;
  }

  return { fixtures: out, byesCount: byesNeeded, rounds: maxDepth + 1 };
}

function parseMinutesFromTime(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const m = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Pure conflict checker for team overlaps and ground overlaps across scheduled fixtures.
 */
export function detectScheduleConflicts(
  fixtures: Array<{
    id: string;
    matchNumber: number;
    roundName: string;
    team1Name: string;
    team2Name: string;
    scheduledDate?: string | null;
    scheduledTime?: string | null;
    groundOrCourt?: string | null;
    status: string;
  }>,
  defaultDurationMin = 60
) {
  const conflicts: Array<{
    type: 'GROUND_OVERLAP' | 'TEAM_OVERLAP';
    fixtureAId: string;
    fixtureBId: string;
    detail: string;
  }> = [];

  const isRealTeam = (n: string) =>
    Boolean(n) && n !== 'BYE' && !n.startsWith('Winner ') && !n.startsWith('Awaiting ') && n !== 'TBD';

  const active = fixtures.filter(
    (f) => f.status !== 'CANCELLED' && f.scheduledDate && f.scheduledTime && f.team2Name !== 'BYE'
  );

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    const startA = parseMinutesFromTime(a.scheduledTime);
    if (startA === null) continue;
    const endA = startA + defaultDurationMin;

    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (a.scheduledDate !== b.scheduledDate) continue;
      const startB = parseMinutesFromTime(b.scheduledTime);
      if (startB === null) continue;
      const endB = startB + defaultDurationMin;

      const overlaps = startA < endB && startB < endA;
      if (!overlaps) continue;

      if (
        a.groundOrCourt &&
        b.groundOrCourt &&
        a.groundOrCourt.trim().toLowerCase() === b.groundOrCourt.trim().toLowerCase()
      ) {
        conflicts.push({
          type: 'GROUND_OVERLAP',
          fixtureAId: a.id,
          fixtureBId: b.id,
          detail: `Ground "${a.groundOrCourt}" double-booked on ${a.scheduledDate} around ${a.scheduledTime} (M${a.matchNumber} vs M${b.matchNumber})`,
        });
      }

      const teamsA = [a.team1Name, a.team2Name].filter(isRealTeam);
      const teamsB = [b.team1Name, b.team2Name].filter(isRealTeam);
      const shared = teamsA.find((t) => teamsB.includes(t));
      if (shared) {
        conflicts.push({
          type: 'TEAM_OVERLAP',
          fixtureAId: a.id,
          fixtureBId: b.id,
          detail: `Team "${shared}" scheduled in two overlapping matches on ${a.scheduledDate} around ${a.scheduledTime} (M${a.matchNumber} vs M${b.matchNumber})`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Splits tournament notice prose / bullet points into clean draft rule clauses.
 */
export function parseNoticeClauses(rawText: string): string[] {
  return String(rawText || '')
    .split(/\r?\n|(?<=\.)\s+(?=\d+[.)])/)
    .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length >= 6 && line.length <= 580)
    .slice(0, 25);
}

export const tournamentEngineService = new TournamentEngineService();
