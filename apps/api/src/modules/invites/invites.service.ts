import {
  buildInviteShareMessages,
  canResendInvite,
  formatDateDMY,
  INVITE_DEFAULTS,
  isInviteExpired,
  maskInviteMobile,
  validateInviteMobile,
  type InviteRole,
  type InviteTargetType,
} from '@sports-ghuru/shared';
import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import { config } from '../../config/index.js';
import {
  encryptInviteMobile,
  generateSignedInviteToken,
  hashInviteMobile,
  hashInviteToken,
  verifySignedInviteTokenFormat,
} from '../../utils/inviteCrypto.js';

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);
const ORGANISER_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL']);
const VALID_TARGET_TYPES = new Set(['MATCH', 'TEAM', 'SERIES', 'TOURNAMENT']);
const VALID_ROLES = new Set(['PLAYER', 'CAPTAIN', 'SCORER', 'UMPIRE', 'ORGANISER']);

let inviteTableReady = false;
async function ensureInviteTable() {
  if (inviteTableReady) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Invite" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "targetType" TEXT NOT NULL,
        "targetId" TEXT NOT NULL,
        "teamSide" TEXT,
        "teamId" TEXT,
        "slotIndex" INTEGER,
        "role" TEXT NOT NULL DEFAULT 'PLAYER',
        "displayNameHint" TEXT,
        "countryCode" TEXT NOT NULL DEFAULT '+91',
        "mobileHash" TEXT NOT NULL,
        "mobileEncrypted" TEXT NOT NULL,
        "mobileLast4" TEXT NOT NULL,
        "tokenHash" TEXT NOT NULL UNIQUE,
        "state" TEXT NOT NULL DEFAULT 'INVITED',
        "resendCount" INTEGER NOT NULL DEFAULT 0,
        "maxResends" INTEGER NOT NULL DEFAULT 3,
        "reminderEnabled" BOOLEAN NOT NULL DEFAULT true,
        "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "acceptedAt" TIMESTAMP(3),
        "declinedAt" TIMESTAMP(3),
        "revokedAt" TIMESTAMP(3),
        "invitedByUserId" TEXT NOT NULL,
        "acceptedUserId" TEXT,
        "acceptedAthleteId" TEXT,
        "consentAcceptedAt" TIMESTAMP(3),
        "isMinor" BOOLEAN NOT NULL DEFAULT false,
        "guardianConsentAt" TIMESTAMP(3),
        "spamReportedAt" TIMESTAMP(3),
        "spamReportReason" TEXT,
        "metadataJson" TEXT NOT NULL DEFAULT '{}',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Invite_targetType_targetId_idx" ON "Invite"("targetType", "targetId");`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Invite_mobileHash_targetType_targetId_idx" ON "Invite"("mobileHash", "targetType", "targetId");`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Invite_invitedByUserId_createdAt_idx" ON "Invite"("invitedByUserId", "createdAt");`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Invite_mobileHash_createdAt_idx" ON "Invite"("mobileHash", "createdAt");`);
    inviteTableReady = true;
  } catch (err) {
    console.warn('[INVITE] ensureInviteTable warning:', err);
  }
}

function httpErr(message: string, statusCode: number, code: string, messageTa?: string) {
  return Object.assign(new Error(message), { statusCode, code, messageTa });
}

function getFrontendBase(): string {
  return String(config.frontendUrl || 'http://localhost:5173').replace(/\/$/, '');
}

async function resolveTargetMeta(targetType: InviteTargetType, targetId: string) {
  if (targetType === 'MATCH') {
    const match = await prisma.scoringMatch.findUnique({
      where: { id: targetId },
      select: {
        id: true,
        title: true,
        sport: true,
        format: true,
        team1Name: true,
        team2Name: true,
        venue: true,
        city: true,
        scheduledAt: true,
        createdByUserId: true,
        scorerUserId: true,
      },
    });
    if (!match) return null;
    return {
      title: match.title,
      sport: match.sport,
      format: match.format,
      team1Name: match.team1Name,
      team2Name: match.team2Name,
      venue: [match.venue, match.city].filter(Boolean).join(', '),
      scheduledAt: match.scheduledAt,
      dateDMY: formatDateDMY(match.scheduledAt),
      ownerUserId: match.createdByUserId,
      scorerUserId: match.scorerUserId,
    };
  }
  if (targetType === 'TEAM') {
    const team = await prisma.team.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, sport: true, city: true, homeGround: true, ownerUserId: true, captainName: true },
    });
    if (!team) return null;
    return {
      title: team.name,
      sport: team.sport,
      format: 'Team Squad',
      team1Name: team.name,
      team2Name: '',
      venue: [team.homeGround, team.city].filter(Boolean).join(', '),
      scheduledAt: null,
      dateDMY: '',
      ownerUserId: team.ownerUserId,
      scorerUserId: null,
    };
  }
  if (targetType === 'TOURNAMENT') {
    const tour = await prisma.tournament.findUnique({
      where: { id: targetId },
      select: { id: true, title: true, sport: true, city: true, venue: true, startDate: true },
    });
    if (!tour) return null;
    return {
      title: tour.title,
      sport: tour.sport,
      format: 'Tournament',
      team1Name: tour.title,
      team2Name: '',
      venue: [tour.venue, tour.city].filter(Boolean).join(', '),
      scheduledAt: tour.startDate || null,
      dateDMY: formatDateDMY(tour.startDate),
      ownerUserId: null,
      scorerUserId: null,
    };
  }
  return {
    title: 'Sports Ghuru Series',
    sport: 'Cricket',
    format: 'Series',
    team1Name: '',
    team2Name: '',
    venue: '',
    scheduledAt: null,
    dateDMY: '',
    ownerUserId: null,
    scorerUserId: null,
  };
}

async function assertCanManageTargetInvites(
  userId: string,
  userRole: string,
  targetType: InviteTargetType,
  targetId: string,
  inviteRole: InviteRole,
  teamId?: string | null
) {
  const roleUpper = String(userRole || '').toUpperCase();
  if (inviteRole === 'ORGANISER' && !ADMIN_ROLES.has(roleUpper)) {
    throw httpErr(
      'Only platform admins can invite an organiser.',
      403,
      'ORGANISER_INVITE_ADMIN_ONLY',
      'Admin mattum dhaan organiser-a invite panna mudiyum.'
    );
  }
  if (ORGANISER_ROLES.has(roleUpper)) return;

  const meta = await resolveTargetMeta(targetType, targetId);
  if (!meta) throw httpErr('Match or team not found.', 404, 'TARGET_NOT_FOUND');

  if (meta.ownerUserId && meta.ownerUserId === userId) return;
  if (meta.scorerUserId && meta.scorerUserId === userId) return;

  // Captain can invite players to their own team (approved Phase 1 rule).
  if (inviteRole === 'PLAYER' && (targetType === 'TEAM' || teamId)) {
    const checkTeamId = targetType === 'TEAM' ? targetId : teamId!;
    const capMembership = await prisma.teamMember.findFirst({
      where: {
        teamId: checkTeamId,
        userId,
        role: { contains: 'captain', mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (capMembership) return;
  }

  throw httpErr(
    'You do not have permission to send invites for this match or team.',
    403,
    'INVITE_FORBIDDEN',
    'Indha match/team ku invite anuppa ungalukku permission illa.'
  );
}

export class InvitesService {
  async createInvite(
    userId: string,
    userRole: string,
    payload: {
      targetType?: string;
      targetId: string;
      teamSide?: string;
      teamId?: string;
      slotIndex?: number;
      role?: string;
      displayNameHint?: string;
      countryCode?: string;
      mobileNumber: string;
      expiryHours?: number;
      maxResends?: number;
      isMinor?: boolean;
      targetTitle?: string;
      team1Name?: string;
      team2Name?: string;
      teamName?: string;
      venue?: string;
      dateDMY?: string;
    }
  ) {
    const targetType = String(payload.targetType || 'MATCH').toUpperCase() as InviteTargetType;
    if (!VALID_TARGET_TYPES.has(targetType)) {
      throw httpErr('Invalid invite target type.', 400, 'INVALID_TARGET_TYPE');
    }
    const role = String(payload.role || 'PLAYER').toUpperCase() as InviteRole;
    if (!VALID_ROLES.has(role)) {
      throw httpErr('Invalid invite role.', 400, 'INVALID_ROLE');
    }
    if (!payload.targetId?.trim()) {
      throw httpErr('Target ID is required.', 400, 'TARGET_REQUIRED');
    }

    const mv = validateInviteMobile(payload.countryCode || '+91', payload.mobileNumber);
    if (!mv.valid) {
      throw httpErr(mv.errorEn || 'Invalid mobile number.', 400, 'INVALID_MOBILE', mv.errorTa);
    }

    await assertCanManageTargetInvites(userId, userRole, targetType, payload.targetId, role, payload.teamId);
    await ensureInviteTable();

    const mobileHash = hashInviteMobile(mv.e164);
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Rate limits (Phase 1 approved defaults: 100/day organiser, 5/day per number)
    const [orgDailyCount, numDailyCount] = await Promise.all([
      prisma.invite.count({ where: { invitedByUserId: userId, createdAt: { gte: dayAgo } } }),
      prisma.invite.count({ where: { mobileHash, createdAt: { gte: dayAgo } } }),
    ]);
    if (orgDailyCount >= INVITE_DEFAULTS.organiserDailyLimit) {
      throw httpErr(
        `Daily invite limit reached (${INVITE_DEFAULTS.organiserDailyLimit}/day). Try again tomorrow.`,
        429,
        'ORGANISER_RATE_LIMITED',
        'Innaikku invite limit mudinjiduchu. Naalaikku try pannunga.'
      );
    }
    if (numDailyCount >= INVITE_DEFAULTS.perNumberDailyLimit) {
      throw httpErr(
        `Too many invites sent to this number today (max ${INVITE_DEFAULTS.perNumberDailyLimit}/day).`,
        429,
        'NUMBER_RATE_LIMITED',
        'Indha number-ku innaikku romba invites anuppittom. Naalaikku try pannunga.'
      );
    }

    // Duplicate-in-target check
    const existingInvite = await prisma.invite.findFirst({
      where: {
        targetType,
        targetId: payload.targetId,
        mobileHash,
        state: { in: ['INVITED', 'ACCEPTED'] },
      },
    });
    if (existingInvite) {
      throw httpErr(
        existingInvite.state === 'ACCEPTED'
          ? 'This player has already accepted an invite for this match.'
          : 'This mobile number already has a pending invite. Use Resend instead.',
        409,
        'DUPLICATE_INVITE',
        existingInvite.state === 'ACCEPTED'
          ? 'Indha player already accept pannitaanga.'
          : 'Indha number-ku already invite pending-la irukku. Resend use pannunga.'
      );
    }

    // Detect if number is already registered (never create duplicate profile!)
    const last10 = mv.nationalNumber.slice(-10);
    const [existingUser, existingAthlete] = await Promise.all([
      prisma.user.findFirst({ where: { phone: { endsWith: last10 } }, select: { id: true, fullName: true } }),
      prisma.athleteProfile.findFirst({ where: { contactPhone: { endsWith: last10 } }, select: { id: true, displayName: true } }),
    ]);
    const alreadyRegistered = Boolean(existingUser || existingAthlete);
    const existingDisplayName = existingAthlete?.displayName || existingUser?.fullName || null;

    // Detect guest player already in match lineup (hint name or phone match)
    let guestMatch = false;
    if (targetType === 'MATCH' && payload.displayNameHint?.trim()) {
      const existingLineup = await prisma.matchLineupPlayer.findFirst({
        where: {
          matchId: payload.targetId,
          athleteProfileId: null,
          playerName: { equals: payload.displayNameHint.trim(), mode: 'insensitive' },
        },
        select: { id: true },
      });
      guestMatch = Boolean(existingLineup);
    }

    const expiryHours = Math.max(1, Math.min(168, Number(payload.expiryHours) || INVITE_DEFAULTS.expiryHours));
    const maxResends = Math.max(0, Math.min(10, Number(payload.maxResends) ?? INVITE_DEFAULTS.maxResends));
    const expiresAt = new Date(Date.now() + expiryHours * 3600_000);
    const { rawToken, tokenHash } = generateSignedInviteToken();

    const meta = await resolveTargetMeta(targetType, payload.targetId);
    const metadata = {
      targetTitle: payload.targetTitle || meta?.title || 'Sports Ghuru Match',
      team1Name: payload.team1Name || meta?.team1Name || '',
      team2Name: payload.team2Name || meta?.team2Name || '',
      teamName: payload.teamName || '',
      venue: payload.venue || meta?.venue || '',
      dateDMY: payload.dateDMY || meta?.dateDMY || '',
      scheduledAt: meta?.scheduledAt || null,
      sport: meta?.sport || 'Cricket',
    };

    const invite = await prisma.invite.create({
      data: {
        targetType,
        targetId: payload.targetId,
        teamSide: payload.teamSide || null,
        teamId: payload.teamId || null,
        slotIndex: payload.slotIndex ?? null,
        role,
        displayNameHint: payload.displayNameHint?.trim() || existingDisplayName || null,
        countryCode: mv.countryCode,
        mobileHash,
        mobileEncrypted: encryptInviteMobile(mv.e164),
        mobileLast4: mv.nationalNumber.slice(-4),
        tokenHash,
        state: 'INVITED',
        resendCount: 0,
        maxResends,
        expiresAt,
        invitedByUserId: userId,
        isMinor: Boolean(payload.isMinor),
        metadataJson: JSON.stringify(metadata),
      },
    });

    await recordAuditLog({
      userId,
      action: 'INVITE_CREATED',
      resourceType: 'Invite',
      resourceId: invite.id,
      details: { targetType, targetId: payload.targetId, role, teamSide: payload.teamSide || null, alreadyRegistered, guestMatch },
    });

    const acceptUrl = `${getFrontendBase()}/invite/${rawToken}`;
    const messages = buildInviteShareMessages({
      targetTitle: metadata.targetTitle,
      team1Name: metadata.team1Name,
      team2Name: metadata.team2Name,
      teamName: metadata.teamName,
      role,
      venue: metadata.venue,
      dateDMY: metadata.dateDMY,
      acceptUrl,
    });

    return {
      invite: {
        id: invite.id,
        targetType: invite.targetType,
        targetId: invite.targetId,
        teamSide: invite.teamSide,
        slotIndex: invite.slotIndex,
        role: invite.role,
        displayNameHint: invite.displayNameHint,
        maskedMobile: maskInviteMobile(invite.countryCode, invite.mobileLast4),
        state: invite.state,
        resendCount: invite.resendCount,
        maxResends: invite.maxResends,
        sentAt: invite.sentAt,
        expiresAt: invite.expiresAt,
        alreadyRegistered,
        existingDisplayName,
        guestMatch,
      },
      acceptUrl,
      messages,
    };
  }

  async listInvitesForTarget(userId: string, userRole: string, targetTypeRaw: string, targetId: string) {
    const targetType = String(targetTypeRaw || 'MATCH').toUpperCase() as InviteTargetType;
    if (!VALID_TARGET_TYPES.has(targetType)) throw httpErr('Invalid target type.', 400, 'INVALID_TARGET_TYPE');
    await assertCanManageTargetInvites(userId, userRole, targetType, targetId, 'PLAYER');
    await ensureInviteTable();

    const rows = await prisma.invite.findMany({
      where: { targetType, targetId },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    const invites = rows.map((r) => {
      const effectiveState = r.state === 'INVITED' && isInviteExpired(r.expiresAt, now) ? 'EXPIRED' : r.state;
      return {
        id: r.id,
        targetType: r.targetType,
        targetId: r.targetId,
        teamSide: r.teamSide,
        slotIndex: r.slotIndex,
        role: r.role,
        displayNameHint: r.displayNameHint,
        maskedMobile: maskInviteMobile(r.countryCode, r.mobileLast4),
        state: effectiveState,
        resendCount: r.resendCount,
        maxResends: r.maxResends,
        sentAt: r.sentAt,
        expiresAt: r.expiresAt,
        acceptedAt: r.acceptedAt,
        isMinor: r.isMinor,
        guardianConsentDone: Boolean(r.guardianConsentAt),
      };
    });

    const acceptedCount = invites.filter((i) => i.state === 'ACCEPTED').length;
    const pendingCount = invites.filter((i) => i.state === 'INVITED').length;

    return {
      invites,
      summary: {
        total: invites.length,
        accepted: acceptedCount,
        pending: pendingCount,
        expired: invites.filter((i) => i.state === 'EXPIRED').length,
        declined: invites.filter((i) => i.state === 'DECLINED').length,
      },
    };
  }

  async resendInvite(userId: string, userRole: string, inviteId: string) {
    const invite = await prisma.invite.findUnique({ where: { id: inviteId } });
    if (!invite) throw httpErr('Invite not found.', 404, 'INVITE_NOT_FOUND');
    await assertCanManageTargetInvites(
      userId,
      userRole,
      invite.targetType as InviteTargetType,
      invite.targetId,
      invite.role as InviteRole,
      invite.teamId
    );
    if (!canResendInvite(invite)) {
      throw httpErr(
        'Resend limit reached or invite is no longer active.',
        400,
        'RESEND_NOT_ALLOWED',
        'Resend limit mudinjiduchu alladhu indha invite active-la illa.'
      );
    }

    const { rawToken, tokenHash } = generateSignedInviteToken();
    const expiresAt = new Date(Date.now() + INVITE_DEFAULTS.expiryHours * 3600_000);
    const updated = await prisma.invite.update({
      where: { id: invite.id },
      data: {
        tokenHash,
        state: 'INVITED',
        resendCount: { increment: 1 },
        sentAt: new Date(),
        expiresAt,
      },
    });
    const metadata = (() => {
      try { return JSON.parse(invite.metadataJson || '{}'); } catch { return {}; }
    })();
    const acceptUrl = `${getFrontendBase()}/invite/${rawToken}`;
    const messages = buildInviteShareMessages({
      targetTitle: metadata.targetTitle || 'Sports Ghuru Match',
      team1Name: metadata.team1Name,
      team2Name: metadata.team2Name,
      teamName: metadata.teamName,
      role: invite.role,
      venue: metadata.venue,
      dateDMY: metadata.dateDMY,
      acceptUrl,
    });
    await recordAuditLog({
      userId,
      action: 'INVITE_RESENT',
      resourceType: 'Invite',
      resourceId: invite.id,
      details: { resendCount: updated.resendCount },
    });
    return {
      invite: { id: updated.id, state: updated.state, resendCount: updated.resendCount, maxResends: updated.maxResends, expiresAt: updated.expiresAt },
      acceptUrl,
      messages,
    };
  }

  async remindAllPending(userId: string, userRole: string, targetTypeRaw: string, targetId: string) {
    const targetType = String(targetTypeRaw || 'MATCH').toUpperCase() as InviteTargetType;
    await assertCanManageTargetInvites(userId, userRole, targetType, targetId, 'PLAYER');
    await ensureInviteTable();
    const pending = await prisma.invite.findMany({
      where: { targetType, targetId, state: 'INVITED' },
    });
    const results = [];
    for (const inv of pending) {
      if (canResendInvite(inv)) {
        results.push(await this.resendInvite(userId, userRole, inv.id));
      }
    }
    return { count: results.length, reminders: results };
  }

  async revokeInvite(userId: string, userRole: string, inviteId: string) {
    const invite = await prisma.invite.findUnique({ where: { id: inviteId } });
    if (!invite) throw httpErr('Invite not found.', 404, 'INVITE_NOT_FOUND');
    await assertCanManageTargetInvites(
      userId,
      userRole,
      invite.targetType as InviteTargetType,
      invite.targetId,
      invite.role as InviteRole,
      invite.teamId
    );
    const updated = await prisma.invite.update({
      where: { id: invite.id },
      data: { state: 'REVOKED', revokedAt: new Date() },
    });
    await recordAuditLog({ userId, action: 'INVITE_REVOKED', resourceType: 'Invite', resourceId: invite.id });
    return { id: updated.id, state: updated.state };
  }

  /** Public landing lookup by signed token — NEVER exposes any phone number! */
  async getPublicInviteByToken(rawToken: string) {
    await ensureInviteTable();
    if (!verifySignedInviteTokenFormat(rawToken)) {
      return { state: 'INVALID', matchCard: null };
    }
    const tokenHash = hashInviteToken(rawToken);
    const invite = await prisma.invite.findUnique({ where: { tokenHash } });
    if (!invite) return { state: 'INVALID', matchCard: null };

    const metadata = (() => {
      try { return JSON.parse(invite.metadataJson || '{}'); } catch { return {}; }
    })();

    const expired = invite.state === 'INVITED' && isInviteExpired(invite.expiresAt);
    const state = expired ? 'EXPIRED' : invite.state;

    return {
      state,
      inviteId: invite.id,
      role: invite.role,
      teamSide: invite.teamSide,
      displayNameHint: invite.displayNameHint,
      isMinor: invite.isMinor,
      expiresAt: invite.expiresAt,
      targetType: invite.targetType,
      targetId: invite.targetId,
      matchCard: {
        title: metadata.targetTitle || 'Sports Ghuru Match',
        sport: metadata.sport || 'Cricket',
        team1Name: metadata.team1Name || '',
        team2Name: metadata.team2Name || '',
        teamName: metadata.teamName || '',
        venue: metadata.venue || '',
        dateDMY: metadata.dateDMY || '',
        scheduledAt: metadata.scheduledAt || null,
      },
    };
  }

  async acceptInvite(
    rawToken: string,
    userId: string | undefined,
    payload: {
      fullName: string;
      playingRole?: string;
      battingStyle?: string;
      bowlingStyle?: string;
      consentAccepted: boolean;
      isMinor?: boolean;
      guardianConsent?: boolean;
    }
  ) {
    if (!verifySignedInviteTokenFormat(rawToken)) {
      throw httpErr('This invite link is invalid.', 400, 'INVITE_INVALID', 'Indha invite link valid illa.');
    }
    const invite = await prisma.invite.findUnique({ where: { tokenHash: hashInviteToken(rawToken) } });
    if (!invite) {
      throw httpErr('Invite not found.', 404, 'INVITE_NOT_FOUND');
    }
    if (invite.state === 'REVOKED') {
      throw httpErr('This invite was cancelled by the organiser.', 410, 'INVITE_REVOKED', 'Organiser indha invite-a cancel pannitaanga.');
    }
    if (invite.state === 'ACCEPTED') {
      throw httpErr('This invite has already been accepted.', 409, 'INVITE_ALREADY_ACCEPTED');
    }
    if (invite.state === 'DECLINED') {
      throw httpErr('This invite was already declined.', 409, 'INVITE_DECLINED');
    }
    if (isInviteExpired(invite.expiresAt)) {
      await prisma.invite.update({ where: { id: invite.id }, data: { state: 'EXPIRED' } });
      throw httpErr('This invite has expired. Ask the organiser to resend.', 410, 'INVITE_EXPIRED', 'Invite expire aayiduchu. Puthiya invite kelunga.');
    }
    if (!payload.consentAccepted) {
      throw httpErr(
        'Please confirm consent to use your number for match updates.',
        400,
        'CONSENT_REQUIRED',
        'Match updates-ku number use panna consent tick pannunga.'
      );
    }

    const isMinor = Boolean(payload.isMinor || invite.isMinor);
    if (isMinor && !payload.guardianConsent) {
      throw httpErr(
        'Guardian consent is required before a minor player profile goes public.',
        400,
        'GUARDIAN_CONSENT_REQUIRED',
        'Minor player-ku parent/guardian consent venum.'
      );
    }

    const cleanName = String(payload.fullName || invite.displayNameHint || '').trim();
    if (cleanName.length < 2) {
      throw httpErr('Please enter your name.', 400, 'NAME_REQUIRED', 'Unga peyara type pannunga.');
    }

    // Check if an existing athlete profile already exists for this phone / user
    let athlete = userId
      ? await prisma.athleteProfile.findFirst({ where: { userId } })
      : null;
    if (!athlete && invite.mobileLast4) {
      const candidates = await prisma.athleteProfile.findMany({
        where: { contactPhone: { endsWith: invite.mobileLast4 } },
        take: 10,
      });
      athlete = candidates.find((c) => hashInviteMobile(`${invite.countryCode}${String(c.contactPhone || '').replace(/\D/g, '').slice(-10)}`) === invite.mobileHash) || null;
    }

    let welcomeBack = false;
    if (athlete) {
      welcomeBack = true;
    } else {
      const slugBase = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'player';
      athlete = await prisma.athleteProfile.create({
        data: {
          userId: userId || null,
          shareSlug: `${slugBase}-${Date.now().toString(36)}`,
          displayName: cleanName,
          isMinor,
          isPublic: !isMinor || Boolean(payload.guardianConsent),
          guardianConsentAt: isMinor && payload.guardianConsent ? new Date() : null,
          claimStatus: userId ? 'CLAIMED' : 'PENDING_CLAIM',
        },
      });
    }

    // Auto-add / convert guest in target MATCH lineup slot (preserving stats/history)
    if (invite.targetType === 'MATCH' && invite.teamSide) {
      const existingGuest = await prisma.matchLineupPlayer.findFirst({
        where: {
          matchId: invite.targetId,
          teamSide: invite.teamSide,
          OR: [
            { athleteProfileId: athlete.id },
            ...(invite.displayNameHint
              ? [{ athleteProfileId: null, playerName: { equals: invite.displayNameHint, mode: 'insensitive' as const } }]
              : []),
          ],
        },
      });
      if (existingGuest) {
        await prisma.matchLineupPlayer.update({
          where: { id: existingGuest.id },
          data: {
            athleteProfileId: athlete.id,
            playerName: cleanName,
            role: payload.playingRole || existingGuest.role,
          },
        });
      } else {
        const matchRow = await prisma.scoringMatch.findUnique({
          where: { id: invite.targetId },
          select: { team1Name: true, team2Name: true },
        });
        const resolvedTeamName =
          invite.teamSide === 'TEAM2'
            ? matchRow?.team2Name || 'Away Team'
            : matchRow?.team1Name || 'Home Team';
        await prisma.matchLineupPlayer.create({
          data: {
            matchId: invite.targetId,
            teamSide: invite.teamSide,
            teamName: resolvedTeamName,
            athleteProfileId: athlete.id,
            playerName: cleanName,
            role: payload.playingRole || 'Player',
            positionOrder: invite.slotIndex ?? 12,
            isCaptain: invite.role === 'CAPTAIN',
            lineupStatus: 'STARTING',
          },
        });
      }
    }

    await prisma.invite.update({
      where: { id: invite.id },
      data: {
        state: 'ACCEPTED',
        acceptedAt: new Date(),
        acceptedUserId: userId || null,
        acceptedAthleteId: athlete.id,
        consentAcceptedAt: new Date(),
        isMinor,
        guardianConsentAt: isMinor && payload.guardianConsent ? new Date() : null,
      },
    });

    await recordAuditLog({
      userId: userId || null,
      action: 'INVITE_ACCEPTED',
      resourceType: 'Invite',
      resourceId: invite.id,
      details: { athleteProfileId: athlete.id, welcomeBack, isMinor },
    });

    return {
      accepted: true,
      welcomeBack,
      message: welcomeBack
        ? `Welcome back, ${athlete.displayName}! You're confirmed.`
        : `You're in, ${athlete.displayName}! Profile claimed.`,
      athleteId: athlete.id,
      displayName: athlete.displayName,
      targetType: invite.targetType,
      targetId: invite.targetId,
    };
  }

  async declineInvite(rawToken: string) {
    if (!verifySignedInviteTokenFormat(rawToken)) throw httpErr('Invalid invite link.', 400, 'INVITE_INVALID');
    const invite = await prisma.invite.findUnique({ where: { tokenHash: hashInviteToken(rawToken) } });
    if (!invite) throw httpErr('Invite not found.', 404, 'INVITE_NOT_FOUND');
    if (invite.state !== 'INVITED') return { state: invite.state };
    await prisma.invite.update({ where: { id: invite.id }, data: { state: 'DECLINED', declinedAt: new Date() } });
    await recordAuditLog({ action: 'INVITE_DECLINED', resourceType: 'Invite', resourceId: invite.id });
    return { state: 'DECLINED' };
  }

  async reportSpam(rawToken: string, reason?: string) {
    if (!verifySignedInviteTokenFormat(rawToken)) throw httpErr('Invalid invite link.', 400, 'INVITE_INVALID');
    const invite = await prisma.invite.findUnique({ where: { tokenHash: hashInviteToken(rawToken) } });
    if (!invite) throw httpErr('Invite not found.', 404, 'INVITE_NOT_FOUND');
    await prisma.invite.update({
      where: { id: invite.id },
      data: { spamReportedAt: new Date(), spamReportReason: String(reason || 'Unwanted invite').slice(0, 240) },
    });
    await recordAuditLog({ action: 'INVITE_SPAM_REPORTED', resourceType: 'Invite', resourceId: invite.id, details: { reason: reason || 'Unwanted invite' } });
    return { reported: true };
  }
}
