import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  formatDateDMY,
  recommendMaxOversPerBowler,
  validateCustomOvers,
} from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { TossAnimationStudio } from './TossAnimationStudio.js';
import { defaultTossDecision } from '../../lib/toss.js';
import { SPORT_META_DISPLAY } from '../ui/SportSelectorGrid.js';
import { PlayerSelectionCard } from '../ui/PlayerSelectionCard.js';
import { PlayerRoleChip } from '../ui/PlayerRoleChip.js';
import { InvitePlayerSheet } from './InvitePlayerSheet.js';
import { LineupInvitePanel } from './LineupInvitePanel.js';
import { useToast } from '../../context/ToastContext.js';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Crown,
  FileText,
  MapPin,
  Play,
  Save,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

interface CreateMatchStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  onOpenCreateTeam?: (sport: string) => void;
  teams: any[];
  asPage?: boolean;
}

const WIZARD_STEPS = [
  { id: 1, label: 'Sport' },
  { id: 2, label: 'Details' },
  { id: 3, label: 'Teams' },
  { id: 4, label: 'Lineups' },
  { id: 5, label: 'Config' },
  { id: 6, label: 'Officials' },
  { id: 7, label: 'Review' },
] as const;

const SPORT_FORMATS: Record<string, string[]> = {
  Cricket: ['T10', 'T20', 'ODI', 'TEST', 'CUSTOM'],
  Football: ['11v11', '9v9', '7v7', '5v5 Futsal'],
  Basketball: ['5v5 FIBA', '5v5 NBA', '3x3 Streetball'],
  Volleyball: ['6v6 Indoor', '4v4 Turf', '2v2 Beach'],
  Kabaddi: ['7v7 Pro Mat', 'U-70kg Junior', 'Open League'],
  Badminton: ['Singles', 'Doubles', 'Mixed Doubles'],
  Tennis: ['Singles', 'Doubles', 'Fast4 Singles'],
};

function getRequiredStarters(sport: string, format: string, ruleDefaults: Record<string, any>): number {
  if (ruleDefaults?.playersPerSide) return Number(ruleDefaults.playersPerSide);
  if (ruleDefaults?.playersOnCourt) return Number(ruleDefaults.playersOnCourt);
  if (ruleDefaults?.startersCount) return Number(ruleDefaults.startersCount);
  const f = (format || '').toLowerCase();
  if (sport === 'Cricket') return 11;
  if (sport === 'Football') return f.includes('5v5') || f.includes('futsal') ? 5 : f.includes('7v7') ? 7 : f.includes('9v9') ? 9 : 11;
  if (sport === 'Basketball') return f.includes('3x3') ? 3 : 5;
  if (sport === 'Volleyball') return f.includes('2v2') || f.includes('beach') ? 2 : f.includes('4v4') ? 4 : 6;
  if (sport === 'Kabaddi') return 7;
  if (sport === 'Badminton' || sport === 'Tennis') return f.includes('double') ? 2 : 1;
  return 2;
}

function checkTeamLineupStatus(
  roster: any[],
  teamName: string,
  sport: string,
  requiredStarters: number,
  ruleProfileType: string
) {
  const starters = roster.filter((r) => !r.isSub);
  const subs = roster.filter((r) => Boolean(r.isSub));
  const hasCaptain = starters.some((p) => Boolean(p.isCaptain)) || roster.some((p) => Boolean(p.isCaptain));
  const hasViceCaptain = starters.some((p) => Boolean(p.isViceCaptain)) || roster.some((p) => Boolean(p.isViceCaptain));
  const hasWK = starters.some((p) => Boolean(p.isWicketkeeper) || String(p.role || '').toLowerCase().includes('keeper'));
  const hasGK = starters.some((p) => String(p.role || '').toLowerCase().includes('goal') || String(p.role || '').toUpperCase() === 'GK');

  const issues: string[] = [];
  if (starters.length !== requiredStarters) {
    issues.push(`${teamName}: needs ${requiredStarters} starters (${starters.length} selected).`);
  }
  if (!hasCaptain) issues.push(`${teamName}: Captain missing.`);
  if (ruleProfileType === 'OFFICIAL' && !hasViceCaptain && requiredStarters >= 5) {
    issues.push(`${teamName}: Vice-Captain required under OFFICIAL rules.`);
  }
  if (sport === 'Cricket' && !hasWK) {
    issues.push(`${teamName}: designated Wicketkeeper missing.`);
  }
  if (sport === 'Football' && !hasGK) {
    issues.push(`${teamName}: designated Goalkeeper missing.`);
  }

  return {
    startersCount: starters.length,
    subsCount: subs.length,
    hasCaptain,
    hasViceCaptain,
    hasWK,
    hasGK,
    valid: issues.length === 0,
    issues,
  };
}

export const CreateMatchStudioModal: React.FC<CreateMatchStudioModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onOpenCreateTeam,
  teams,
  asPage = false,
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [quickMode, setQuickMode] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [inningsBreakMins, setInningsBreakMins] = useState(10);
  const [superOverEnabled, setSuperOverEnabled] = useState(true);
  const [step, setStep] = useState<number>(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tournaments, setTournaments] = useState<any[]>([]);

  // Step 1: Sport
  const [sport, setSport] = useState('Cricket');

  // Step 2: Match Information
  const [title, setTitle] = useState('');
  const [tournamentId, setTournamentId] = useState('');
  const [competitionCategory, setCompetitionCategory] = useState('Senior Club');
  const [format, setFormat] = useState('T20');
  const todayIso = (() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();
  const [matchDate, setMatchDate] = useState(todayIso);
  const [startTime, setStartTime] = useState('16:00');
  const [venue, setVenue] = useState('Chepauk MAC B-Ground');
  const [city, setCity] = useState('Chennai');
  const [description, setDescription] = useState('');
  const [ruleProfileType, setRuleProfileType] = useState<'OFFICIAL' | 'COMPETITION' | 'LOCAL' | 'FRIENDLY'>('OFFICIAL');

  // Step 3 & 4: Teams & Verified Lineups
  const [team1Id, setTeam1Id] = useState<string | null>(null);
  const [team2Id, setTeam2Id] = useState<string | null>(null);
  const [team1Name, setTeam1Name] = useState('');
  const [team2Name, setTeam2Name] = useState('');
  const [team1Short, setTeam1Short] = useState('');
  const [team2Short, setTeam2Short] = useState('');
  const [team1Logo, setTeam1Logo] = useState<string | null>(null);
  const [team2Logo, setTeam2Logo] = useState<string | null>(null);
  const [team1Roster, setTeam1Roster] = useState<any[]>([]);
  const [team2Roster, setTeam2Roster] = useState<any[]>([]);
  const [lineupSideTab, setLineupSideTab] = useState<'TEAM1' | 'TEAM2'>('TEAM1');
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);
  const [inviteNameHint, setInviteNameHint] = useState('');
  const [inviteSlotIndex, setInviteSlotIndex] = useState<number | undefined>(undefined);
  const [inviteRefresh, setInviteRefresh] = useState(0);

  // Step 5: Sport-Specific Config (fetched from rule engine + customizable)
  const [ruleDefaults, setRuleDefaults] = useState<Record<string, any>>({});
  const [overs, setOvers] = useState(20);
  const [ballsPerOver, setBallsPerOver] = useState(6);
  const [maxOversPerBowler, setMaxOversPerBowler] = useState(4);
  const [powerplayOvers, setPowerplayOvers] = useState(6);
  const [ballType, setBallType] = useState('White Leather');
  const [periodMinutes, setPeriodMinutes] = useState(45);
  const [shotClockSeconds, setShotClockSeconds] = useState(24);
  const [foulLimit, setFoulLimit] = useState(5);
  const [maxSubs, setMaxSubs] = useState(5);
  const [bestOfSets, setBestOfSets] = useState(3);
  const [targetPoints, setTargetPoints] = useState(21);
  const [decidingSetPoints, setDecidingSetPoints] = useState(15);
  const [noAdScoring, setNoAdScoring] = useState(false);
  const [raidSeconds, setRaidSeconds] = useState(30);
  const [tossWinner, setTossWinner] = useState<'PENDING' | 'TEAM1' | 'TEAM2'>('PENDING');
  const [tossDecision, setTossDecision] = useState(defaultTossDecision('Cricket'));
  const [fetchedTeams, setFetchedTeams] = useState<any[] | null>(null);

  // Step 6: Officials & Permissions
  const [organiserName, setOrganiserName] = useState('');
  const [scorerName, setScorerName] = useState('');
  const [assistantScorerName, setAssistantScorerName] = useState('');
  const [officialName, setOfficialName] = useState('');

  useEffect(() => {
    if (!isOpen && !asPage) return;
    setError(null);
    api
      .get('/tournaments?limit=25')
      .then((res) => {
        if (res.data.success) setTournaments(res.data.data || []);
      })
      .catch(() => {});
  }, [isOpen, asPage]);

  useEffect(() => {
    api
      .get(`/matches/rules/${encodeURIComponent(sport)}?format=${encodeURIComponent(format)}&profileType=${ruleProfileType}`)
      .then((res) => {
        if (res.data.success && res.data.data) {
          const d = res.data.data;
          setRuleDefaults(d);
          // FIX: cricket.engine.ts returns `d.overs`, not `d.oversPerInnings`.
          const nextOvers = Number(d.overs ?? d.oversPerInnings);
          if (Number.isFinite(nextOvers) && nextOvers >= 1) {
            setOvers(nextOvers);
            if (!d.maxOversPerBowler) {
              setMaxOversPerBowler(recommendMaxOversPerBowler(nextOvers));
            }
          }
          if (d.ballsPerOver) setBallsPerOver(Number(d.ballsPerOver));
          if (d.maxOversPerBowler) setMaxOversPerBowler(Number(d.maxOversPerBowler));
          if (d.powerplayOvers !== undefined) setPowerplayOvers(Number(d.powerplayOvers));
          if (d.halfMinutes) setPeriodMinutes(Number(d.halfMinutes));
          if (d.periodMinutes) setPeriodMinutes(Number(d.periodMinutes));
          if (d.shotClockSeconds) setShotClockSeconds(Number(d.shotClockSeconds));
          if (d.personalFoulLimit) setFoulLimit(Number(d.personalFoulLimit));
          if (d.maxSubstitutions) setMaxSubs(Number(d.maxSubstitutions));
          if (d.bestOfSets) setBestOfSets(Number(d.bestOfSets));
          if (d.pointsPerGame) setTargetPoints(Number(d.pointsPerGame));
          if (d.pointsPerSet) setTargetPoints(Number(d.pointsPerSet));
          if (d.decidingSetPoints) setDecidingSetPoints(Number(d.decidingSetPoints));
          if (d.raidSeconds) setRaidSeconds(Number(d.raidSeconds));
        }
      })
      .catch(() => {});
  }, [sport, format, ruleProfileType]);

  // Teams are fetched for the WIZARD's selected sport (not whatever filter
  // the parent page happened to have), so the picker can never offer — or
  // hide — teams of the wrong sport. Prop teams remain as an initial fallback.
  useEffect(() => {
    if (!isOpen && !asPage) return;
    let cancelled = false;
    api
      .get(`/matches/teams?sport=${encodeURIComponent(sport)}`)
      .then((res) => {
        if (!cancelled && res.data.success) setFetchedTeams(res.data.data || []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sport, isOpen, asPage]);

  const requiredStarters = useMemo(
    () => getRequiredStarters(sport, format, ruleDefaults),
    [sport, format, ruleDefaults]
  );

  const t1Check = useMemo(
    () => checkTeamLineupStatus(team1Roster, team1Name || 'Home Team', sport, requiredStarters, ruleProfileType),
    [team1Roster, team1Name, sport, requiredStarters, ruleProfileType]
  );
  const t2Check = useMemo(
    () => checkTeamLineupStatus(team2Roster, team2Name || 'Away Team', sport, requiredStarters, ruleProfileType),
    [team2Roster, team2Name, sport, requiredStarters, ruleProfileType]
  );

  if (!isOpen && !asPage) return null;

  const sportTeams = (fetchedTeams ?? teams).filter(
    (t) => String(t.sport || '').trim().toLowerCase() === sport.trim().toLowerCase()
  );

  const normalizeTeamRoster = (team: any) => {
    const raw: any[] = Array.isArray(team.roster) ? team.roster : [];
    const capName = team.captainName;
    const vcName = team.viceCaptainName;
    return raw.map((r, idx) => ({
      ...r,
      isCaptain: Boolean(r.isCaptain) || (capName ? r.playerName === capName : idx === 0),
      isViceCaptain: Boolean(r.isViceCaptain) || (vcName ? r.playerName === vcName : idx === 1),
      isWicketkeeper: Boolean(r.isWicketkeeper) || String(r.role || '').toLowerCase().includes('keeper'),
      isLibero: Boolean(r.isLibero) || String(r.role || '').toLowerCase().includes('libero'),
      isSub: idx >= requiredStarters,
    }));
  };

  const selectRegisteredTeam = (slot: 1 | 2, team: any) => {
    setError(null);
    const normalized = normalizeTeamRoster(team);
    if (slot === 1) {
      setTeam1Id(team.id);
      setTeam1Name(team.name);
      setTeam1Short(team.shortCode || team.name.slice(0, 3).toUpperCase());
      setTeam1Logo(team.logoUrl || null);
      setTeam1Roster(normalized);
      if (team.homeGround && !venue) setVenue(team.homeGround);
    } else {
      setTeam2Id(team.id);
      setTeam2Name(team.name);
      setTeam2Short(team.shortCode || team.name.slice(0, 3).toUpperCase());
      setTeam2Logo(team.logoUrl || null);
      setTeam2Roster(normalized);
    }
  };

  const toggleRosterAttr = (side: 'TEAM1' | 'TEAM2', idx: number, field: 'isSub' | 'isCaptain' | 'isViceCaptain' | 'isWicketkeeper' | 'isLibero') => {
    const updater = (prev: any[]) =>
      prev.map((item, i) => {
        if (field === 'isCaptain' && i !== idx) return { ...item, isCaptain: false };
        if (field === 'isViceCaptain' && i !== idx) return { ...item, isViceCaptain: false };
        if (field === 'isWicketkeeper' && i !== idx) return { ...item, isWicketkeeper: false };
        if (i !== idx) return item;
        const nextVal = !Boolean(item[field]);
        const next = { ...item, [field]: nextVal };
        if (field === 'isCaptain' && nextVal && next.isViceCaptain) next.isViceCaptain = false;
        if (field === 'isViceCaptain' && nextVal && next.isCaptain) next.isCaptain = false;
        if (field === 'isSub' && !nextVal && sport === 'Football' && prev.every((x) => !String(x.role || '').toLowerCase().includes('goal'))) {
          next.role = 'Goalkeeper';
        }
        return next;
      });
    if (side === 'TEAM1') setTeam1Roster(updater);
    else setTeam2Roster(updater);
  };

  const handleSportChange = (nextSport: string) => {
    setSport(nextSport);
    setTeam1Id(null);
    setTeam2Id(null);
    setTeam1Roster([]);
    setTeam2Roster([]);
    // Clear stale identity from the previous sport (names/shorts/logos kept
    // showing the old teams in previews until reselected).
    setTeam1Name('');
    setTeam2Name('');
    setTeam1Short('');
    setTeam2Short('');
    setTeam1Logo(null);
    setTeam2Logo(null);
    setTossWinner('PENDING');
    const defaultFmt = (SPORT_FORMATS[nextSport] || ['Standard'])[0];
    setFormat(defaultFmt === 'T10' ? 'T20' : defaultFmt);
    setTossDecision(defaultTossDecision(nextSport));
  };

  const resolvedTitle =
    title.trim() || `${team1Short || team1Name || 'Team A'} vs ${team2Short || team2Name || 'Team B'} • ${format}`;

  const validateBeforeNext = (): boolean => {
    setError(null);
    if (step === 2 && !venue.trim()) {
      setError('Venue / Ground name is required.');
      return false;
    }
    if (step === 3) {
      if (!team1Id || !team2Id) {
        setError('Please select both Home and Away registered teams to continue.');
        return false;
      }
      if (team1Id === team2Id) {
        setError('Home and Away teams must be different registered teams.');
        return false;
      }
    }
    if (step === 4) {
      const combinedIssues = [...t1Check.issues, ...t2Check.issues];
      if (combinedIssues.length > 0) {
        setError(combinedIssues[0]);
        return false;
      }
    }
    return true;
  };

  const submitMatch = async (mode: 'DRAFT' | 'SCHEDULED' | 'LIVE') => {
    setError(null);
    if (!team1Id || !team2Id) {
      setError('Matches require two registered Sports Ghuru teams.');
      setStep(3);
      return;
    }
    if (team1Id === team2Id) {
      setError('Home and Away teams must be different.');
      setStep(3);
      return;
    }
    if (mode !== 'DRAFT' && (!t1Check.valid || !t2Check.valid)) {
      setError([...t1Check.issues, ...t2Check.issues][0]);
      setStep(4);
      return;
    }

    if (sport === 'Cricket' && mode !== 'DRAFT') {
      const ovCheck = validateCustomOvers({
        overs: Number(overs),
        ballsPerOver: Number(ballsPerOver),
        maxOversPerBowler: Number(maxOversPerBowler),
        powerplayOvers: Number(powerplayOvers),
      });
      if (!ovCheck.valid) {
        setError(ovCheck.errors[0]);
        return;
      }
    }

    setSaving(true);
    try {
      const cap1 = team1Roster.find((p) => p.isCaptain)?.playerName || null;
      const vc1 = team1Roster.find((p) => p.isViceCaptain)?.playerName || null;
      const cap2 = team2Roster.find((p) => p.isCaptain)?.playerName || null;
      const vc2 = team2Roster.find((p) => p.isViceCaptain)?.playerName || null;

      const rulesConfig = {
        overs: sport === 'Cricket' ? Number(overs) || 20 : undefined,
        oversPerInnings: sport === 'Cricket' ? Number(overs) || 20 : undefined,
        ballsPerOver: sport === 'Cricket' ? Number(ballsPerOver) || 6 : undefined,
        maxOversPerBowler: sport === 'Cricket' ? Number(maxOversPerBowler) || recommendMaxOversPerBowler(Number(overs) || 20) : undefined,
        powerplayOvers: sport === 'Cricket' ? Number(powerplayOvers) : undefined,
        inningsBreakMins: sport === 'Cricket' ? Number(inningsBreakMins) || 10 : undefined,
        superOverEnabled: sport === 'Cricket' ? superOverEnabled : undefined,
        ballType: sport === 'Cricket' ? ballType : undefined,
        halfMinutes: ['Football', 'Kabaddi'].includes(sport) ? Number(periodMinutes) : undefined,
        periodMinutes: sport === 'Basketball' ? Number(periodMinutes) : undefined,
        shotClockSeconds: sport === 'Basketball' ? Number(shotClockSeconds) : undefined,
        personalFoulLimit: sport === 'Basketball' ? Number(foulLimit) : undefined,
        maxSubstitutions: ['Football', 'Basketball', 'Kabaddi'].includes(sport) ? Number(maxSubs) : undefined,
        maxSubsPerSet: sport === 'Volleyball' ? Number(maxSubs) : undefined,
        bestOfSets: ['Volleyball', 'Badminton', 'Tennis'].includes(sport) ? Number(bestOfSets) : undefined,
        pointsPerGame: sport === 'Badminton' ? Number(targetPoints) : undefined,
        pointsPerSet: sport === 'Volleyball' ? Number(targetPoints) : undefined,
        decidingSetPoints: sport === 'Volleyball' ? Number(decidingSetPoints) : undefined,
        noAdScoring: sport === 'Tennis' ? noAdScoring : undefined,
        raidSeconds: sport === 'Kabaddi' ? Number(raidSeconds) : undefined,
        tossWinner: tossWinner === 'TEAM1' ? team1Name : tossWinner === 'TEAM2' ? team2Name : null,
        tossDecision: tossWinner !== 'PENDING' ? tossDecision : null,
        organiserName: organiserName.trim() || null,
        officialName: officialName.trim() || null,
        scorerName: scorerName.trim() || null,
        assistantScorerName: assistantScorerName.trim() || null,
        description: description.trim() || null,
        team1Short: team1Short || team1Name.slice(0, 3).toUpperCase(),
        team2Short: team2Short || team2Name.slice(0, 3).toUpperCase(),
        team1Captain: cap1,
        team1ViceCaptain: vc1,
        team2Captain: cap2,
        team2ViceCaptain: vc2,
        team1Roster,
        team2Roster,
      };

      const res = await api.post('/matches', {
        title: resolvedTitle,
        sport,
        format,
        ruleProfileType,
        competitionCategory,
        tournamentId: tournamentId || null,
        venue: venue.trim() || 'Sports Ghuru Ground',
        city: city.trim() || 'Chennai',
        scheduledAt: `${matchDate}T${startTime}`,
        status: mode === 'DRAFT' ? 'DRAFT' : 'SCHEDULED',
        team1Id,
        team2Id,
        team1Name: team1Name.trim(),
        team2Name: team2Name.trim(),
        tossWinner: tossWinner === 'TEAM1' ? team1Name : tossWinner === 'TEAM2' ? team2Name : null,
        tossDecision: tossWinner !== 'PENDING' ? tossDecision : null,
        requireRegisteredTeams: true,
        rulesConfig,
      });

      if (res.data.success) {
        const createdId = res.data.data.id;
        if (mode === 'LIVE') {
          try {
            await api.patch(`/matches/${createdId}/status`, { status: 'LIVE' });
          } catch (liveErr: any) {
            // Never claim "launched LIVE" when the launch actually failed.
            setError(
              `Match created, but going LIVE failed: ${liveErr.response?.data?.error?.message || liveErr.response?.data?.message || 'complete the toss/lineups and start manually from the scorecard.'}`
            );
            onCreated();
            if (!asPage) onClose();
            navigate(`/matches/${createdId}`);
            return;
          }
        }
        toast.success(
          mode === 'DRAFT' ? 'Match saved as draft' : mode === 'LIVE' ? 'Match launched LIVE' : 'Match scheduled cleanly'
        );
        onCreated();
        if (!asPage) onClose();
        navigate(mode === 'LIVE' ? `/matches/${createdId}/score` : `/matches/${createdId}`);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error?.message || 'Could not create match.');
    } finally {
      setSaving(false);
    }
  };

  const activeRosterSide = lineupSideTab === 'TEAM1' ? team1Roster : team2Roster;
  const activeRosterCheck = lineupSideTab === 'TEAM1' ? t1Check : t2Check;
  const activeTeamTitle = lineupSideTab === 'TEAM1' ? team1Name : team2Name;

  const content = (
    <div
      className={`w-full max-w-6xl bg-brand-card border border-slate-800 ${
        asPage ? 'rounded-3xl mx-auto' : 'rounded-3xl shadow-2xl my-auto'
      } overflow-hidden`}
    >
      {/* Wizard Header */}
      <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-brand-navy">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/35 flex items-center justify-center text-cyan-400 shrink-0">
            <Swords className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-black text-white text-base sm:text-lg truncate">
              {quickMode ? 'Quick Match Setup' : 'Full 7-Step Match Wizard'}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {quickMode
                ? `Step ${step <= 3 ? 1 : step === 4 ? 2 : step <= 6 ? 3 : 4} of 4 · ${sport} · ${overs} ov`
                : `Step ${step} of 7: ${WIZARD_STEPS[step - 1].label} · ${sport} (${ruleProfileType})`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setQuickMode((v) => !v);
              setError(null);
            }}
            className="min-h-[36px] px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200"
          >
            {quickMode ? 'Full 7 steps' : 'Quick 4 steps'}
          </button>
          {!asPage && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Match Wizard"
              className="touch-target flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Stepper Ribbon — Clean 4 pills in Quick Mode: Teams -> Lineups -> Overs & Toss -> Confirm */}
      {quickMode ? (
        <div className="px-3 sm:px-6 py-3 bg-brand-midnight border-b border-slate-800 grid grid-cols-4 gap-1.5">
          {[
            { id: 1, target: 3, label: '1. Teams' },
            { id: 2, target: 4, label: '2. Lineup' },
            { id: 3, target: 5, label: '3. Overs & Toss' },
            { id: 4, target: 7, label: '4. Confirm' },
          ].map((st) => {
            const activeIdx = step <= 3 ? 1 : step === 4 ? 2 : step <= 6 ? 3 : 4;
            const isCur = activeIdx === st.id;
            const isDone = activeIdx > st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStep(st.target)}
                className={`min-h-[38px] px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black border truncate transition-all ${
                  isCur
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : isDone
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-brand-card text-slate-300 border-slate-800'
                }`}
              >
                {isDone ? '✓ ' : ''}{st.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="px-4 sm:px-6 py-3 bg-brand-midnight border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {WIZARD_STEPS.map((st) => {
            const isCur = step === st.id;
            const isDone = step > st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  if (st.id <= step) setStep(st.id);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap border flex items-center gap-1.5 transition-all shrink-0 ${
                  isCur
                    ? 'bg-blue-600 text-white border-blue-500'
                    : isDone
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-brand-card text-slate-500 border-slate-800'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-black/25 flex items-center justify-center text-xs">
                  {isDone ? '✓' : st.id}
                </span>
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="p-4 sm:p-6 pb-28 sm:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[78vh] overflow-y-auto">
        {/* LEFT: STEP FORM (7 cols) */}
        <div className="lg:col-span-7 space-y-5 text-xs">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: SELECT SPORT */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-black text-white text-sm sm:text-base">1. Choose Sport Engine</h3>
                <p className="text-slate-400 mt-0.5">Select from 7 supported federation rule engines.</p>
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-3">
                {Object.entries(SPORT_META_DISPLAY).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSportChange(key)}
                    className={`touch-target p-4 rounded-2xl border text-left transition-all ${
                      sport === key
                        ? 'bg-blue-600/20 border-blue-500 shadow-lg shadow-blue-600/15'
                        : 'bg-brand-navy border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-2xl">{meta.emoji}</div>
                    <div className="font-black text-white text-sm mt-2">{meta.label}</div>
                    <div className="text-xs text-emerald-300 font-bold mt-0.5">{meta.formats}</div>
                    <div className="text-xs text-slate-400 mt-1">{meta.tagline}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: MATCH INFORMATION */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="font-black text-white text-sm sm:text-base">2. Match Details &amp; Competition Profile</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">Match Title (optional — auto-fills from teams)</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Chennai Super Premier League — Quarter Final"
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Tournament (Optional)</label>
                  <select
                    value={tournamentId}
                    onChange={(e) => setTournamentId(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="">Independent Club / Match</option>
                    {tournaments
                      .filter((t) => !t.sport || t.sport === sport)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Match Format *</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    {(SPORT_FORMATS[sport] || ['Standard']).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Category</label>
                  <select
                    value={competitionCategory}
                    onChange={(e) => setCompetitionCategory(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    {['Open', 'Senior Club', 'U-19', 'U-16', 'Women / Girls', 'Corporate'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Competition Rule Profile</label>
                  <select
                    value={ruleProfileType}
                    onChange={(e) => setRuleProfileType(e.target.value as any)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    <option value="OFFICIAL">OFFICIAL (Federation Laws)</option>
                    <option value="COMPETITION">COMPETITION (Tournament Rules)</option>
                    <option value="LOCAL">LOCAL (League Overrides)</option>
                    <option value="FRIENDLY">FRIENDLY (Social / Practice)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Match Date * <span className="text-emerald-300 font-normal">({formatDateDMY(matchDate)})</span>
                  </label>
                  <input
                    type="date"
                    value={matchDate}
                    onChange={(e) => setMatchDate(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Start Time *</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Venue / Ground *</label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">Match Notes / Playing Conditions</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional fixture description or ground notes..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: SELECT TEAMS */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-white text-sm sm:text-base">3. Select Registered {sport} Teams</h3>
                  <p className="text-slate-400">Matches require two distinct registered {sport} teams.</p>
                </div>
                {onOpenCreateTeam && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!asPage) onClose();
                      onOpenCreateTeam(sport);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black inline-flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" /> + Create {sport} Team
                  </button>
                )}
              </div>

              {sportTeams.length < 2 && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 font-bold">
                  Found {sportTeams.length} registered {sport} team(s). Create at least 2 {sport} teams to unlock Step 4.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2].map((slot) => {
                  const selectedId = slot === 1 ? team1Id : team2Id;
                  const otherId = slot === 1 ? team2Id : team1Id;
                  const selTeam = sportTeams.find((t) => t.id === selectedId);
                  return (
                    <div key={slot} className="p-4 rounded-2xl bg-brand-navy border border-slate-800 space-y-3">
                      <label className={`block font-black uppercase text-xs ${slot === 1 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {slot === 1 ? 'Home / Team 1' : 'Away / Team 2'}
                      </label>
                      <select
                        value={selectedId || ''}
                        onChange={(e) => {
                          const found = sportTeams.find((t) => t.id === e.target.value);
                          if (found) selectRegisteredTeam(slot as 1 | 2, found);
                        }}
                        className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                      >
                        <option value="">-- Select Registered {sport} Team --</option>
                        {sportTeams.map((t) => (
                          <option key={t.id} value={t.id} disabled={t.id === otherId}>
                            {t.name} ({t.roster?.length || 0} players) {t.id === otherId ? '— Selected' : ''}
                          </option>
                        ))}
                      </select>

                      {selTeam && (
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between text-white font-bold">
                            <span>{selTeam.name}</span>
                            <span className="text-emerald-300">{selTeam.roster?.length || 0} squad</span>
                          </div>
                          {selTeam.captainName && (
                            <div className="text-amber-300 flex items-center gap-1">
                              <Crown className="w-3 h-3" /> Captain: {selTeam.captainName}
                            </div>
                          )}
                          {selTeam.viceCaptainName && (
                            <div className="text-cyan-300">Vice-Captain: {selTeam.viceCaptainName}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick Format & Overs Bar (always visible on Step 1 — no hidden modal needed) */}
              {sport === 'Cricket' && (
                <div className="p-4 rounded-2xl bg-brand-navy border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-white text-xs uppercase tracking-wider">Format &amp; Overs</span>
                    <span className="text-xs font-bold text-emerald-300">
                      {overs} overs · max {maxOversPerBowler}/bowler
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { fmt: 'T10', ov: 10 },
                      { fmt: 'T20', ov: 20 },
                      { fmt: 'ODI', ov: 50 },
                      { fmt: 'CUSTOM', ov: 12 },
                      { fmt: 'CUSTOM', ov: 5 },
                    ].map((preset) => {
                      const active = overs === preset.ov && (preset.fmt === 'CUSTOM' || format === preset.fmt);
                      return (
                        <button
                          key={`${preset.fmt}-${preset.ov}`}
                          type="button"
                          onClick={() => {
                            setFormat(preset.fmt);
                            setOvers(preset.ov);
                            setMaxOversPerBowler(recommendMaxOversPerBowler(preset.ov));
                            if (powerplayOvers > preset.ov) setPowerplayOvers(preset.ov);
                          }}
                          className={`min-h-[40px] rounded-xl text-xs font-black border transition-colors ${
                            active
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {preset.ov} ov
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Custom overs (1–50)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={overs}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setOvers(v);
                          if (Number.isFinite(v) && v >= 1) {
                            setMaxOversPerBowler(recommendMaxOversPerBowler(v));
                            if (powerplayOvers > v) setPowerplayOvers(v);
                          }
                        }}
                        className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Date ({formatDateDMY(matchDate)})</label>
                      <input
                        type="date"
                        value={matchDate}
                        onChange={(e) => setMatchDate(e.target.value)}
                        className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: SQUAD & LINEUP VALIDATION */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-white text-sm sm:text-base">4. Verify Playing Lineup &amp; Roles</h3>
                  <p className="text-slate-400">
                    Exact starters required: <strong className="text-white">{requiredStarters} per side</strong>
                  </p>
                </div>

                <div className="flex gap-2">
                  {(['TEAM1', 'TEAM2'] as const).map((side) => {
                    const chk = side === 'TEAM1' ? t1Check : t2Check;
                    const nm = side === 'TEAM1' ? team1Name : team2Name;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setLineupSideTab(side)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 ${
                          lineupSideTab === side
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-brand-navy text-slate-300 border-slate-800'
                        }`}
                      >
                        <span className="truncate max-w-[110px]">{nm || side}</span>
                        <span className={chk.valid ? 'text-emerald-300' : 'text-amber-300'}>
                          {chk.startersCount}/{requiredStarters}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visible Completion Status Meter */}
              <div
                className={`p-3.5 rounded-2xl border space-y-2 ${
                  activeRosterCheck.valid
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-amber-500/10 border-amber-500/40'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <PlayerRoleChip
                    kind={activeRosterCheck.startersCount === requiredStarters ? 'STARTING' : 'INELIGIBLE'}
                    customLabel={`Lineup: ${activeRosterCheck.startersCount}/${requiredStarters}`}
                  />
                  <PlayerRoleChip
                    kind={activeRosterCheck.hasCaptain ? 'CAPTAIN' : 'INELIGIBLE'}
                    customLabel={`Captain: ${activeRosterCheck.hasCaptain ? 'Assigned' : 'Missing'}`}
                  />
                  {ruleProfileType === 'OFFICIAL' && requiredStarters >= 5 && (
                    <PlayerRoleChip
                      kind={activeRosterCheck.hasViceCaptain ? 'VICE_CAPTAIN' : 'INELIGIBLE'}
                      customLabel={`Vice-Captain: ${activeRosterCheck.hasViceCaptain ? 'Assigned' : 'Missing'}`}
                    />
                  )}
                  {sport === 'Cricket' && (
                    <PlayerRoleChip
                      kind={activeRosterCheck.hasWK ? 'WICKETKEEPER' : 'INELIGIBLE'}
                      customLabel={`Wicketkeeper: ${activeRosterCheck.hasWK ? 'Assigned' : 'Missing'}`}
                    />
                  )}
                  {sport === 'Football' && (
                    <PlayerRoleChip
                      kind={activeRosterCheck.hasGK ? 'GOALKEEPER' : 'INELIGIBLE'}
                      customLabel={`Goalkeeper: ${activeRosterCheck.hasGK ? 'Assigned' : 'Missing'}`}
                    />
                  )}
                </div>
                {activeRosterCheck.issues.length > 0 && (
                  <div className="text-xs font-bold text-amber-200">{activeRosterCheck.issues.join(' • ')}</div>
                )}
              </div>

              {/* Mobile Invitation Panel (Pillar A — added around existing lineup, zero rebuild) */}
              <LineupInvitePanel
                targetType="TEAM"
                targetId={lineupSideTab === 'TEAM1' ? team1Id : team2Id}
                expectedCount={requiredStarters}
                refreshToken={inviteRefresh}
                onOpenInvite={() => {
                  setInviteNameHint('');
                  setInviteSlotIndex(activeRosterCheck.startersCount < requiredStarters ? activeRosterCheck.startersCount + 1 : undefined);
                  setInviteSheetOpen(true);
                }}
              />

              {/* Player Selection List */}
              {activeRosterSide.length === 0 ? (
                <div className="p-6 rounded-2xl bg-brand-navy border border-dashed border-slate-700 text-center text-slate-400">
                  No registered players in {activeTeamTitle}. Save as Draft or update team roster first.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {activeRosterSide.map((p, idx) => (
                    <PlayerSelectionCard
                      key={`${p.playerName}-${idx}`}
                      name={p.playerName}
                      role={p.role}
                      photoUrl={p.photoUrl}
                      jerseyNumber={p.jerseyNumber}
                      isVerified={p.isVerified}
                      isCaptain={Boolean(p.isCaptain)}
                      isViceCaptain={Boolean(p.isViceCaptain)}
                      isWicketkeeper={sport === 'Cricket' && Boolean(p.isWicketkeeper)}
                      isGoalkeeper={sport === 'Football' && String(p.role || '').toLowerCase().includes('goal')}
                      isLibero={sport === 'Volleyball' && Boolean(p.isLibero)}
                      selected={!p.isSub}
                      rightSlot={
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleRosterAttr(lineupSideTab, idx, 'isSub')}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border ${
                              !p.isSub
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-800 text-blue-300 border-slate-700'
                            }`}
                          >
                            {!p.isSub ? 'STARTER' : 'BENCH'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleRosterAttr(lineupSideTab, idx, 'isCaptain')}
                            className={`min-h-[32px] px-2 rounded-lg text-xs font-black border ${
                              p.isCaptain ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            C
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleRosterAttr(lineupSideTab, idx, 'isViceCaptain')}
                            className={`min-h-[32px] px-2 rounded-lg text-xs font-black border ${
                              p.isViceCaptain ? 'bg-cyan-400 text-slate-950 border-cyan-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            VC
                          </button>
                          {sport === 'Cricket' && (
                            <button
                              type="button"
                              onClick={() => toggleRosterAttr(lineupSideTab, idx, 'isWicketkeeper')}
                              className={`min-h-[32px] px-2 rounded-lg text-xs font-black border ${
                                p.isWicketkeeper ? 'bg-purple-500 text-white border-purple-400' : 'bg-slate-900 text-slate-400 border-slate-700'
                              }`}
                            >
                              WK
                            </button>
                          )}
                          {sport === 'Volleyball' && (
                            <button
                              type="button"
                              onClick={() => toggleRosterAttr(lineupSideTab, idx, 'isLibero')}
                              className={`min-h-[32px] px-2 rounded-lg text-xs font-black border ${
                                p.isLibero ? 'bg-purple-500 text-white border-purple-400' : 'bg-slate-900 text-slate-400 border-slate-700'
                              }`}
                            >
                              L
                            </button>
                          )}
                        </div>
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: SPORT-SPECIFIC CONFIGURATION & TOSS */}
          {step === 5 && (
            <div className="space-y-4">
              <h3 className="font-black text-white text-sm sm:text-base">
                5. {sport} Match Rules &amp; Playing Configuration
              </h3>

              {sport === 'Cricket' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-200 text-xs font-bold">
                    {overs} overs per side · Auto max {maxOversPerBowler} overs/bowler (editable in draft; locks after toss)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Overs per Side (1–50)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={overs}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setOvers(v);
                          if (Number.isFinite(v) && v >= 1) {
                            setMaxOversPerBowler(recommendMaxOversPerBowler(v));
                            if (powerplayOvers > v) setPowerplayOvers(v);
                          }
                        }}
                        className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Balls / Over (4–10)</label>
                      <input type="number" min={4} max={10} value={ballsPerOver} onChange={(e) => setBallsPerOver(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Max Overs / Bowler</label>
                      <input type="number" min={1} max={Math.max(1, overs)} value={maxOversPerBowler} onChange={(e) => setMaxOversPerBowler(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Powerplay Overs</label>
                      <input type="number" min={0} max={Math.max(0, overs)} value={powerplayOvers} onChange={(e) => setPowerplayOvers(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Break (mins)</label>
                      <input type="number" min={0} max={60} value={inningsBreakMins} onChange={(e) => setInningsBreakMins(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Ball Type</label>
                      <select value={ballType} onChange={(e) => setBallType(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white">
                        {['White Leather', 'Red Leather', 'Pink Ball', 'Hard Tennis', 'Soft Tennis'].map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 cursor-pointer">
                    <span className="font-bold text-slate-200">Super Over if tied</span>
                    <input
                      type="checkbox"
                      checked={superOverEnabled}
                      onChange={(e) => setSuperOverEnabled(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500"
                    />
                  </label>
                </div>
              )}

              {sport === 'Football' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Half Duration (Mins)</label>
                    <input type="number" min={10} max={45} value={periodMinutes} onChange={(e) => setPeriodMinutes(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Max Substitutions</label>
                    <input type="number" min={1} max={12} value={maxSubs} onChange={(e) => setMaxSubs(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                </div>
              )}

              {sport === 'Basketball' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Quarter Mins</label>
                    <input type="number" min={5} max={15} value={periodMinutes} onChange={(e) => setPeriodMinutes(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Shot Clock (sec)</label>
                    <input type="number" min={12} max={35} value={shotClockSeconds} onChange={(e) => setShotClockSeconds(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Personal Foul Limit</label>
                    <input type="number" min={3} max={6} value={foulLimit} onChange={(e) => setFoulLimit(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                </div>
              )}

              {sport === 'Volleyball' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Best of Sets</label>
                    <select value={bestOfSets} onChange={(e) => setBestOfSets(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white">
                      <option value={3}>Best of 3</option>
                      <option value={5}>Best of 5</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Points / Set</label>
                    <input type="number" min={15} max={30} value={targetPoints} onChange={(e) => setTargetPoints(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Deciding Set Pts</label>
                    <input type="number" min={11} max={25} value={decidingSetPoints} onChange={(e) => setDecidingSetPoints(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                </div>
              )}

              {sport === 'Kabaddi' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Half Duration (Mins)</label>
                    <input type="number" min={10} max={25} value={periodMinutes} onChange={(e) => setPeriodMinutes(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Raid Clock (Sec)</label>
                    <input type="number" min={20} max={45} value={raidSeconds} onChange={(e) => setRaidSeconds(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Max Subs</label>
                    <input type="number" min={1} max={10} value={maxSubs} onChange={(e) => setMaxSubs(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                  </div>
                </div>
              )}

              {(sport === 'Badminton' || sport === 'Tennis') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Best of Sets / Games</label>
                    <select value={bestOfSets} onChange={(e) => setBestOfSets(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white">
                      <option value={3}>Best of 3</option>
                      {sport === 'Tennis' && <option value={5}>Best of 5</option>}
                    </select>
                  </div>
                  {sport === 'Badminton' && (
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Points / Game</label>
                      <input type="number" min={11} max={21} value={targetPoints} onChange={(e) => setTargetPoints(Number(e.target.value))} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    </div>
                  )}
                  {sport === 'Tennis' && (
                    <label className="touch-target sm:col-span-2 flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 cursor-pointer">
                      <span className="font-bold text-white">Enable No-Ad Deuce Scoring</span>
                      <input type="checkbox" checked={noAdScoring} onChange={(e) => setNoAdScoring(e.target.checked)} className="w-4 h-4 accent-emerald-500" />
                    </label>
                  )}
                </div>
              )}

              {/* Toss for EVERY sport (previously Cricket-only, so other
                  sports were always submitted with a null toss). */}
              <div>
                <h4 className="font-black text-white text-sm mb-2">Toss — {sport}</h4>
                <TossAnimationStudio
                  sport={sport}
                  team1Name={team1Name || 'Home Team'}
                  team2Name={team2Name || 'Away Team'}
                  team1Short={team1Short}
                  team2Short={team2Short}
                  tossWinner={tossWinner}
                  tossDecision={tossDecision}
                  useTeamSideTokens
                  onChangeWinner={(val) => setTossWinner(val as any)}
                  onChangeDecision={setTossDecision}
                />
              </div>
            </div>
          )}

          {/* STEP 6: OFFICIALS & PERMISSIONS */}
          {step === 6 && (
            <div className="space-y-4">
              <h3 className="font-black text-white text-sm sm:text-base">6. Assign Officials &amp; Scoring Team</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Match Organiser</label>
                  <input type="text" placeholder="Organiser full name" value={organiserName} onChange={(e) => setOrganiserName(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Referee / Umpire</label>
                  <input type="text" placeholder="Official umpire / referee" value={officialName} onChange={(e) => setOfficialName(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Primary Match Scorer</label>
                  <input type="text" placeholder="Lead scorer name" value={scorerName} onChange={(e) => setScorerName(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Assistant Scorer (Optional)</label>
                  <input type="text" placeholder="Assistant scorer name" value={assistantScorerName} onChange={(e) => setAssistantScorerName(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-brand-navy border border-slate-800 text-slate-300 leading-relaxed">
                <strong className="text-cyan-300">Server-Authoritative Security:</strong> Only the match creator, assigned scorer, or Sports Ghuru Officials/Admins can mutate live match state. Every rule snapshot is locked on match creation.
              </div>
            </div>
          )}

          {/* STEP 7: REVIEW & CONFIRM */}
          {step === 7 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-brand-navy border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-300 text-sm flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" /> Match Ready Checklist
                  </span>
                  {t1Check.valid && t2Check.valid ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-black">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Validated
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-black">
                      Lineups incomplete — Draft only
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                  <div><span className="text-slate-500">Match:</span> <strong className="text-white">{resolvedTitle}</strong></div>
                  <div><span className="text-slate-500">Sport &amp; Rules:</span> <strong className="text-white">{sport} • {format} ({ruleProfileType})</strong></div>
                  <div><span className="text-slate-500">Venue:</span> <strong className="text-white">{venue}, {city}</strong></div>
                  <div><span className="text-slate-500">Schedule:</span> <strong className="text-white">{formatDateDMY(matchDate)} · {startTime}</strong></div>
                  {sport === 'Cricket' && (
                    <div><span className="text-slate-500">Overs:</span> <strong className="text-white">{overs} per side (max {maxOversPerBowler}/bowler)</strong></div>
                  )}
                  <div>
                    <span className="text-slate-500">Toss:</span>{' '}
                    <strong className={tossWinner === 'PENDING' ? 'text-amber-300' : 'text-emerald-300'}>
                      {tossWinner === 'TEAM1'
                        ? `${team1Name} won · ${tossDecision}`
                        : tossWinner === 'TEAM2'
                          ? `${team2Name} won · ${tossDecision}`
                          : 'Pending (set in Step 3)'}
                    </strong>
                  </div>
                  <div><span className="text-slate-500">{team1Name}:</span> <strong className="text-emerald-300">{t1Check.startersCount} Starters</strong></div>
                  <div><span className="text-slate-500">{team2Name}:</span> <strong className="text-amber-300">{t2Check.startersCount} Starters</strong></div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitMatch('DRAFT')}
                  className="touch-target py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black flex items-center justify-center gap-2 border border-slate-700"
                >
                  <FileText className="w-4 h-4 text-slate-300" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving || !t1Check.valid || !t2Check.valid}
                  title={!t1Check.valid || !t2Check.valid ? 'Complete both playing lineups (Step 4) before scheduling' : undefined}
                  onClick={() => submitMatch('SCHEDULED')}
                  className="touch-target py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Calendar className="w-4 h-4" />
                  Schedule Match
                </button>
                <button
                  type="button"
                  disabled={saving || !t1Check.valid || !t2Check.valid}
                  title={!t1Check.valid || !t2Check.valid ? 'Complete both playing lineups (Step 4) before going live' : undefined}
                  onClick={() => submitMatch('LIVE')}
                  className="touch-target py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  <Play className="w-4 h-4" />
                  Go LIVE &amp; Score
                </button>
              </div>
            </div>
          )}

          {/* Quick Match inline Advanced toggle inside Step 3 */}
          {quickMode && step === 3 && (
            <div className="pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-xs font-bold text-cyan-300 hover:underline"
              >
                {showAdvanced ? 'Hide advanced format & overs settings' : 'Change sport, format, date or custom overs (Advanced)'}
              </button>
              {showAdvanced && (
                <div className="mt-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Format</label>
                    <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 text-white font-bold">
                      {(SPORT_FORMATS[sport] || ['Standard']).map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  {sport === 'Cricket' && (
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Overs (1–50)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={overs}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setOvers(v);
                          if (Number.isFinite(v) && v >= 1) setMaxOversPerBowler(recommendMaxOversPerBowler(v));
                        }}
                        className="w-full min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 text-white"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Date ({formatDateDMY(matchDate)})</label>
                    <input type="date" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} className="w-full min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 text-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Start time</label>
                    <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 text-white" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-800">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (quickMode && step === 7) setStep(5);
                    else if (quickMode && step === 5) setStep(4);
                    else if (quickMode && step === 4) setStep(3);
                    else setStep(step - 1);
                  }}
                  className="touch-target px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold"
                >
                  ← Back
                </button>
              )}
              {step >= 3 && step < 7 && team1Id && team2Id && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitMatch('DRAFT')}
                  className="touch-target px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Save Draft
                </button>
              )}
            </div>
            {step < 7 && (
              <button
                type="button"
                onClick={() => {
                  if (validateBeforeNext()) {
                    if (quickMode && step <= 2) setStep(3);
                    else if (quickMode && step === 5) setStep(7);
                    else setStep(step + 1);
                  }
                }}
                className="touch-target px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
              >
                Continue →
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: BROADCAST PREVIEW (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Broadcast Matchup Preview
          </div>
          <div className="rounded-3xl border border-slate-700/80 bg-brand-midnight p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-black uppercase">
                {SPORT_META_DISPLAY[sport]?.emoji} {sport} • {format}
              </span>
              <span className="text-xs font-bold text-slate-400">{competitionCategory}</span>
            </div>

            <div className="text-center font-black text-base text-white">{resolvedTitle}</div>

            <div className="grid grid-cols-11 items-center gap-2 py-2">
              <div className="col-span-5 flex flex-col items-center text-center gap-1.5">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 overflow-hidden flex items-center justify-center">
                  {team1Logo ? <img src={team1Logo} alt="T1" className="w-full h-full object-cover" loading="lazy" decoding="async" /> : <Shield className="w-6 h-6 text-emerald-400" />}
                </div>
                <div className="font-black text-sm truncate w-full">{team1Name || 'Home Team'}</div>
                <span className="text-xs text-slate-400">
                  {team1Roster.length > 0 ? `${t1Check.startersCount}/${requiredStarters} starters` : 'Lineup TBD'}
                </span>
              </div>
              <div className="col-span-1 text-center text-xs font-black text-slate-500">VS</div>
              <div className="col-span-5 flex flex-col items-center text-center gap-1.5">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 overflow-hidden flex items-center justify-center">
                  {team2Logo ? <img src={team2Logo} alt="T2" className="w-full h-full object-cover" loading="lazy" decoding="async" /> : <Shield className="w-6 h-6 text-amber-400" />}
                </div>
                <div className="font-black text-sm truncate w-full">{team2Name || 'Away Team'}</div>
                <span className="text-xs text-slate-400">
                  {team2Roster.length > 0 ? `${t2Check.startersCount}/${requiredStarters} starters` : 'Lineup TBD'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {venue}, {city}
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" /> {formatDateDMY(matchDate)} · {startTime}
              </div>
              <div className="flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" /> {ruleProfileType} Profile
              </div>
            </div>
          </div>
        </div>
      </div>
      <InvitePlayerSheet
        isOpen={inviteSheetOpen}
        onClose={() => setInviteSheetOpen(false)}
        targetType="TEAM"
        targetId={(lineupSideTab === 'TEAM1' ? team1Id : team2Id) || ''}
        targetTitle={resolvedTitle}
        teamSide={lineupSideTab}
        teamId={lineupSideTab === 'TEAM1' ? team1Id : team2Id}
        teamName={activeTeamTitle}
        team1Name={team1Name}
        team2Name={team2Name}
        venue={[venue, city].filter(Boolean).join(', ')}
        dateDMY={formatDateDMY(matchDate)}
        slotIndex={inviteSlotIndex}
        initialNameHint={inviteNameHint}
        onInvited={() => setInviteRefresh((n) => n + 1)}
      />
    </div>
  );

  if (asPage) return content;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-5 overflow-y-auto">
      {content}
    </div>
  );
};
