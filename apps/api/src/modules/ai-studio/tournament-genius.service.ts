import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

export interface PlanInput {
  tournamentId?: string | null;
  sport: string;
  teamNames?: string[];
  teamCount?: number;
  format?: 'AUTO' | 'KNOCKOUT' | 'LEAGUE' | 'GROUP_PLUS_KNOCKOUT';
  days: number;
  startDate: string;
  startTime?: string;
  dailyEndTime?: string;
  matchDurationMinutes?: number;
  restGapMinutes?: number;
  venues?: string[];
  lang?: AiLanguage;
}

export interface ProposedFixture {
  roundName: string;
  matchNumber: number;
  team1Name: string;
  team2Name: string;
  venueName: string;
  scheduledDate: string;
  scheduledTime: string;
}

function addDaysIso(startIso: string, add: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return startIso;
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
}

function minutesToHhMm(totalMins: number): string {
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function hhMmToMinutes(hhmm: string, fallback: number): number {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  return Number(m[1]) * 60 + Number(m[2]);
}

function defaultDurationBySport(sport: string): number {
  const s = String(sport || '').toLowerCase();
  if (s === 'badminton' || s === 'table tennis') return 25;
  if (s === 'kabaddi' || s === 'volleyball') return 40;
  if (s === 'basketball') return 50;
  if (s === 'football') return 60;
  if (s === 'tennis') return 60;
  return 60; // Cricket short format default
}

export async function proposeTournamentPlan(
  input: PlanInput,
  actor?: { userId?: string | null; role?: string }
) {
  const sport = String(input.sport || 'Cricket').trim();
  const days = Math.max(1, Math.min(14, Number(input.days) || 1));
  const venues = Array.isArray(input.venues) && input.venues.filter(Boolean).length > 0
    ? input.venues.map((v) => String(v).trim()).filter(Boolean)
    : ['Main Ground'];

  const rawNames = Array.isArray(input.teamNames)
    ? input.teamNames.map((n) => String(n).trim()).filter(Boolean)
    : [];
  const count = rawNames.length > 0 ? rawNames.length : Math.max(2, Math.min(64, Number(input.teamCount) || 8));
  const teams = rawNames.length > 0 ? rawNames : Array.from({ length: count }, (_, i) => `Team ${i + 1}`);

  const startDate = input.startDate || new Date().toISOString().slice(0, 10);
  const startMin = hhMmToMinutes(input.startTime || '08:00', 8 * 60);
  const endMin = hhMmToMinutes(input.dailyEndTime || '18:00', 18 * 60);
  const matchDuration = Math.max(15, Number(input.matchDurationMinutes) || defaultDurationBySport(sport));
  const restGap = Math.max(0, Number(input.restGapMinutes ?? 10));
  const slotStep = matchDuration + restGap;
  const slotsPerVenuePerDay = Math.max(1, Math.floor((Math.max(endMin - startMin, matchDuration)) / slotStep));
  const totalAvailableSlots = slotsPerVenuePerDay * venues.length * days;

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'TOURNAMENT_GENIUS',
    lang: input.lang || 'en',
    cacheKeySeed: `tgenius:${sport}:${teams.join(',')}:${days}:${venues.join(',')}:${input.format || 'AUTO'}:${startDate}:${matchDuration}:${restGap}`,
    resourceType: 'Tournament',
    resourceId: input.tournamentId || null,
    sources: [
      { type: 'PLANNER_INPUT', id: `${teams.length}_TEAMS_${days}_DAYS`, label: `${teams.length} teams, ${days} day(s), ${venues.length} venue(s)` },
      ...(input.tournamentId ? [{ type: 'Tournament', id: input.tournamentId }] : []),
    ],
    deterministicFn: () => {
      // Choose optimal format when AUTO
      const requested = input.format || 'AUTO';
      let recommendedFormat: 'KNOCKOUT' | 'LEAGUE' | 'GROUP_PLUS_KNOCKOUT';
      let formatReason: string;

      if (requested !== 'AUTO') {
        recommendedFormat = requested;
        formatReason = `Using organiser-selected format (${requested}).`;
      } else if (teams.length <= 6 && totalAvailableSlots >= (teams.length * (teams.length - 1)) / 2) {
        recommendedFormat = 'LEAGUE';
        formatReason = `${teams.length} teams fit cleanly in a single round-robin league (${(teams.length * (teams.length - 1)) / 2} matches).`;
      } else if (teams.length >= 12 && totalAvailableSlots >= teams.length - 1) {
        const koTotal = teams.length - 1;
        const gpkApprox = teams.length === 16 ? 24 + 7 : teams.length + 3;
        if (gpkApprox <= totalAvailableSlots) {
          recommendedFormat = 'GROUP_PLUS_KNOCKOUT';
          formatReason = `${teams.length} teams fit Group + Knockout within ${totalAvailableSlots} available slot(s).`;
        } else {
          recommendedFormat = 'KNOCKOUT';
          formatReason = `${teams.length} teams across ${days} day(s) and ${venues.length} venue(s) (${totalAvailableSlots} slots): Knockout (${koTotal} matches) avoids time overrun.`;
        }
      } else {
        recommendedFormat = 'KNOCKOUT';
        formatReason = `Knockout (${teams.length - 1} matches) guarantees completion inside ${totalAvailableSlots} available slot(s).`;
      }

      // Build groups & match pairings
      const groups: Array<{ name: string; teams: string[] }> = [];
      const pairings: Array<{ roundName: string; team1Name: string; team2Name: string }> = [];

      if (recommendedFormat === 'LEAGUE') {
        groups.push({ name: 'League Table', teams });
        for (let i = 0; i < teams.length; i++) {
          for (let j = i + 1; j < teams.length; j++) {
            pairings.push({ roundName: 'League Stage', team1Name: teams[i], team2Name: teams[j] });
          }
        }
      } else if (recommendedFormat === 'GROUP_PLUS_KNOCKOUT') {
        const groupCount = teams.length >= 12 ? 4 : 2;
        for (let g = 0; g < groupCount; g++) {
          groups.push({ name: `Group ${String.fromCharCode(65 + g)}`, teams: [] });
        }
        teams.forEach((t, idx) => groups[idx % groupCount].teams.push(t));
        for (const grp of groups) {
          for (let i = 0; i < grp.teams.length; i++) {
            for (let j = i + 1; j < grp.teams.length; j++) {
              pairings.push({ roundName: grp.name, team1Name: grp.teams[i], team2Name: grp.teams[j] });
            }
          }
        }
        if (groupCount === 4) {
          pairings.push({ roundName: 'Quarter-Final', team1Name: 'A1', team2Name: 'B2' });
          pairings.push({ roundName: 'Quarter-Final', team1Name: 'B1', team2Name: 'A2' });
          pairings.push({ roundName: 'Quarter-Final', team1Name: 'C1', team2Name: 'D2' });
          pairings.push({ roundName: 'Quarter-Final', team1Name: 'D1', team2Name: 'C2' });
        }
        pairings.push({ roundName: 'Semi-Final', team1Name: 'TBD SF1-A', team2Name: 'TBD SF1-B' });
        pairings.push({ roundName: 'Semi-Final', team1Name: 'TBD SF2-A', team2Name: 'TBD SF2-B' });
        pairings.push({ roundName: 'Final', team1Name: 'TBD Finalist 1', team2Name: 'TBD Finalist 2' });
      } else {
        // Pure Knockout with BYE support to next power of 2
        let pow = 2;
        while (pow < teams.length) pow *= 2;
        const padded = [...teams];
        while (padded.length < pow) padded.push('BYE');

        for (let i = 0; i < pow / 2; i++) {
          pairings.push({
            roundName: pow === 16 ? 'Round of 16' : pow === 8 ? 'Quarter-Final' : pow === 4 ? 'Semi-Final' : 'Round 1',
            team1Name: padded[i],
            team2Name: padded[pow - 1 - i],
          });
        }
        let nextSize = pow / 2;
        while (nextSize >= 2) {
          const rName = nextSize === 8 ? 'Quarter-Final' : nextSize === 4 ? 'Semi-Final' : nextSize === 2 ? 'Final' : `Round of ${nextSize}`;
          for (let i = 0; i < nextSize / 2; i++) {
            pairings.push({ roundName: rName, team1Name: `Winner M${i * 2 + 1}`, team2Name: `Winner M${i * 2 + 2}` });
          }
          nextSize /= 2;
        }
      }

      // Allocate across days × venues × slots
      const conflicts: string[] = [];
      const fixtures: ProposedFixture[] = pairings.map((p, idx) => {
        const dayIdx = Math.floor(idx / (slotsPerVenuePerDay * venues.length));
        const withinDay = idx % (slotsPerVenuePerDay * venues.length);
        const venueIdx = withinDay % venues.length;
        const slotIdx = Math.floor(withinDay / venues.length);
        const scheduledDate = addDaysIso(startDate, dayIdx);
        const scheduledTime = minutesToHhMm(startMin + slotIdx * slotStep);
        if (dayIdx >= days) {
          conflicts.push(`Match ${idx + 1} (${p.roundName}) overflows Day ${days} — consider adding another ground or reducing match duration.`);
        }
        return {
          roundName: p.roundName,
          matchNumber: idx + 1,
          team1Name: p.team1Name,
          team2Name: p.team2Name,
          venueName: venues[venueIdx],
          scheduledDate,
          scheduledTime,
        };
      });

      const feasibilitySummary =
        conflicts.length === 0
          ? `Feasible: ${fixtures.length} matches fit within ${totalAvailableSlots} slot(s) across ${days} day(s) & ${venues.length} venue(s).`
          : `Schedule tight: ${fixtures.length} matches exceed ${totalAvailableSlots} available slot(s) (${conflicts.length} overflow alert(s)).`;

      return {
        requiresApproval: true,
        sport,
        teamCount: teams.length,
        days,
        venues,
        recommendedFormat,
        formatReason,
        matchDurationMinutes: matchDuration,
        restGapMinutes: restGap,
        totalAvailableSlots,
        totalMatches: fixtures.length,
        groups,
        fixtures,
        conflicts,
        feasibilitySummary,
      };
    },
  });
}

export async function approveTournamentPlan(
  tournamentId: string,
  actor: { userId: string; role: string },
  fixtures: ProposedFixture[],
  recommendedFormat?: string
) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) throw Object.assign(new Error('Tournament not found'), { statusCode: 404 });

  const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actor.role);
  if (!isAdmin && tournament.organizerId !== actor.userId) {
    throw Object.assign(new Error('Only the tournament organiser or admin can approve fixtures.'), { statusCode: 403 });
  }
  if (!Array.isArray(fixtures) || fixtures.length === 0) {
    throw Object.assign(new Error('At least one fixture is required to approve.'), { statusCode: 400 });
  }

  // Preserve any already-COMPLETED or LIVE fixtures; only replace SCHEDULED drafts
  const created = await prisma.$transaction(async (tx) => {
    await tx.tournamentFixture.deleteMany({
      where: { tournamentId, status: 'SCHEDULED' },
    });

    const rows = [];
    for (const f of fixtures) {
      const row = await tx.tournamentFixture.create({
        data: {
          tournamentId,
          roundName: String(f.roundName || 'Round 1'),
          matchNumber: Number(f.matchNumber) || 1,
          team1Name: String(f.team1Name || 'TBD'),
          team2Name: String(f.team2Name || 'TBD'),
          groundOrCourt: String(f.venueName || tournament.venue || 'Main Ground'),
          scheduledDate: String(f.scheduledDate || tournament.startDate),
          scheduledTime: String(f.scheduledTime || '08:00'),
          scheduledAt: `${f.scheduledDate || tournament.startDate}T${f.scheduledTime || '08:00'}:00`,
          status: 'SCHEDULED',
        },
      });
      rows.push(row);
    }

    if (recommendedFormat) {
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { competitionFormat: recommendedFormat },
      });
    }
    return rows;
  });

  await recordAuditLog({
    userId: actor.userId,
    action: 'AI_TOURNAMENT_PLAN_APPROVED',
    resourceType: 'Tournament',
    resourceId: tournamentId,
    details: { fixturesCreated: created.length, recommendedFormat: recommendedFormat || null },
  });

  return { tournamentId, fixturesCreated: created.length, fixtures: created };
}
