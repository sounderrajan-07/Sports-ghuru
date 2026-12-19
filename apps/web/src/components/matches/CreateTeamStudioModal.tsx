import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../lib/api.js';
import { PROFILE_THEMES, sanitizeMobileDigits, validateIndianMobile } from '@sports-ghuru/shared';
import { getProfileTheme } from '../athletes/AthleteTradingCard.js';
import { SportTacticalBoard } from './SportTacticalBoard.js';
import {
  Award,
  Check,
  Copy,
  Crown,
  Flame,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';

interface CreateTeamStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (createdTeam?: any) => void;
  /** Sport preselected by the caller (e.g. the match wizard's current sport). */
  initialSport?: string;
}

const SPORT_META: Record<
  string,
  { emoji: string; squadHint: string; targetSize: number; roles: string[] }
> = {
  Cricket: {
    emoji: '🏏',
    squadHint: '11v11 • XI + Subs',
    targetSize: 11,
    roles: ['Opening Batter', 'Middle Order', 'All-Rounder', 'Fast Bowler', 'Spin Bowler', 'Wicketkeeper'],
  },
  Football: {
    emoji: '⚽',
    squadHint: '11v11 • Pitch',
    targetSize: 11,
    roles: ['Striker', 'Winger', 'Attacking Mid', 'Defensive Mid', 'Center Back', 'Fullback', 'Goalkeeper'],
  },
  Basketball: {
    emoji: '🏀',
    squadHint: '5v5 • Court',
    targetSize: 5,
    roles: ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'],
  },
  Volleyball: {
    emoji: '🏐',
    squadHint: '6v6 • Net',
    targetSize: 6,
    roles: ['Setter', 'Outside Hitter', 'Opposite', 'Middle Blocker', 'Libero'],
  },
  Kabaddi: {
    emoji: '🤼',
    squadHint: '7v7 • Mat',
    targetSize: 7,
    roles: ['Lead Raider', 'Support Raider', 'All-Rounder', 'Left Corner', 'Right Corner', 'Cover Defender'],
  },
  Badminton: {
    emoji: '🏸',
    squadHint: '1v1 / 2v2 Tie',
    targetSize: 4,
    roles: ['Singles Specialist', 'Doubles Right', 'Doubles Left', 'Mixed Doubles'],
  },
  Tennis: {
    emoji: '🎾',
    squadHint: '1v1 / 2v2 Tie',
    targetSize: 4,
    roles: ['Singles Player', 'Doubles Specialist', 'Mixed Doubles'],
  },
};

const CREST_PRESETS = [
  { id: 'shield', label: 'Shield', Icon: Shield },
  { id: 'crown', label: 'Crown', Icon: Crown },
  { id: 'flame', label: 'Flame', Icon: Flame },
  { id: 'zap', label: 'Bolt', Icon: Zap },
  { id: 'trophy', label: 'Trophy', Icon: Trophy },
];

const JERSEY_PATTERNS = [
  { id: 'solid', label: 'Solid Pro' },
  { id: 'stripes', label: 'Vertical Stripes' },
  { id: 'sash', label: 'Diagonal Sash' },
  { id: 'collar', label: 'Dual Collar' },
];

export const CreateTeamStudioModal: React.FC<CreateTeamStudioModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  initialSport,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Brand, Kit & Division
  const [name, setName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [sport, setSport] = useState('Cricket');
  const [city, setCity] = useState('Chennai');
  const [homeGround, setHomeGround] = useState('');
  const [motto, setMotto] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [crestIcon, setCrestIcon] = useState('shield');
  const [jerseyPattern, setJerseyPattern] = useState('sash');
  const [themeColor, setThemeColor] = useState('EMERALD_STRIKER');
  const [ageDivision, setAgeDivision] = useState('Open / Senior');
  const [teamTier, setTeamTier] = useState('Club / District');
  const [joinPolicy, setJoinPolicy] = useState('Verified Athletes Only');

  // Step 2: Sport-Specific Tactical Details
  const [sportDetails, setSportDetails] = useState<Record<string, any>>({
    formatPreference: 'T20',
    ballType: 'White Leather',
    pitchPreference: 'Balanced Track',
    battingApproach: 'Powerplay Blitz',
    bowlingSpearhead: 'Pace Battery',
    tossPreference: 'Condition Based',
    matchFormat: '11v11 Full Pitch',
    formation: '4-3-3',
    playingStyle: 'High Press',
    markingSystem: 'Zonal Marking',
    defensiveLine: 'High Line',
    tieFormat: 'Singles + Doubles',
    courtSurface: 'Synthetic Mat',
    playSystem: 'Pace & Space',
    defensiveScheme: 'Man-to-Man',
    quarterRules: '4x10m FIBA',
    rotationSystem: '5-1 (Single Setter)',
    serveStrategy: 'Jump Float',
    liberoRule: 'Active Libero',
    matType: 'Synthetic Mat',
    weightCategory: 'Open',
    raidStrategy: 'Do-or-Die Specialists',
    defenseSetup: 'Ankle-Hold Corners',
  });

  // Step 3: Registered Squad Builder & Phone Invite
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [captainName, setCaptainName] = useState('');
  const [viceCaptainName, setViceCaptainName] = useState('');
  const [coachName, setCoachName] = useState('');
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('');
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);
  const [roster, setRoster] = useState<
    Array<{
      userId?: string | null;
      athleteProfileId?: string | null;
      usernameOrPhone: string;
      playerName: string;
      role: string;
      jerseyNumber: string;
      photoUrl?: string | null;
      isVerified?: boolean;
      isStarter?: boolean;
      isPhoneInvite?: boolean;
    }>
  >([]);

  // Preselect the caller's sport each time the studio opens (the wizard
  // passes its current sport so a Kabaddi team is never started as Cricket).
  useEffect(() => {
    if (isOpen && initialSport && SPORT_META[initialSport]) {
      setSport(initialSport);
    }
  }, [isOpen, initialSport]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = lookupQuery.trim();
    if (trimmed.length === 1) {
      setLookupResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get(`/matches/players/lookup?sport=${encodeURIComponent(sport)}&q=${encodeURIComponent(trimmed)}`);
        if (res.data.success) {
          // Lookup API is sport-agnostic; keep athletes of this sport (or
          // registered users with no sport profile yet).
          const rows = (res.data.data || []).filter((p: any) => {
            const sports: string[] = Array.isArray(p.sports) ? p.sports : [];
            return sports.length === 0 || sports.some((s) => String(s).toLowerCase() === sport.toLowerCase());
          });
          setLookupResults(rows);
        }
      } catch {
        setLookupResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [lookupQuery, isOpen, sport]);

  const handleSportChange = (nextSport: string) => {
    if (nextSport === sport) return;
    setSport(nextSport);
    // Roles/roster built for the previous sport don't carry over.
    setRoster([]);
    setInviteRole('');
    setLookupResults([]);
  };

  const activeSportMeta = SPORT_META[sport] || SPORT_META.Cricket;
  const rolesForSport = activeSportMeta.roles;

  const minRequiredPlayers = useMemo(() => {
    const fmt = String(sportDetails?.matchFormat || sportDetails?.courtFormat || '').toLowerCase();
    if (sport === 'Cricket') return 11;
    if (sport === 'Football') {
      if (fmt.includes('5v5') || fmt.includes('futsal')) return 5;
      if (fmt.includes('7v7')) return 7;
      if (fmt.includes('9v9')) return 9;
      return 11;
    }
    if (sport === 'Kabaddi') return 7;
    if (sport === 'Volleyball') {
      if (fmt.includes('2v2') || fmt.includes('beach')) return 2;
      if (fmt.includes('4v4')) return 4;
      return 6;
    }
    if (sport === 'Basketball') return fmt.includes('3x3') ? 3 : 5;
    if (sport === 'Badminton' || sport === 'Tennis') return 2;
    return 2;
  }, [sport, sportDetails]);

  const squadChemistry = useMemo(() => {
    const target = minRequiredPlayers;
    const countScore = Math.min(60, Math.round((roster.length / target) * 60));
    const captainScore = captainName ? 20 : 0;
    const distinctRoles = new Set(roster.map((r) => r.role)).size;
    const roleScore = Math.min(20, distinctRoles * 5);
    const total = Math.min(100, countScore + captainScore + roleScore);
    const roleCounts: Record<string, number> = {};
    for (const m of roster) {
      roleCounts[m.role] = (roleCounts[m.role] || 0) + 1;
    }
    const missingHints: string[] = [];
    if (sport === 'Cricket') {
      if (!roster.some((r) => r.role.toLowerCase().includes('wicketkeeper'))) missingHints.push('1 Wicketkeeper');
      if (roster.filter((r) => r.role.toLowerCase().includes('bowler')).length < 2) missingHints.push('2+ Bowlers');
    } else if (sport === 'Football') {
      if (!roster.some((r) => r.role.toLowerCase().includes('goalkeeper'))) missingHints.push('1 Goalkeeper');
    } else if (sport === 'Volleyball') {
      if (!roster.some((r) => r.role.toLowerCase().includes('setter'))) missingHints.push('1 Setter');
    } else if (sport === 'Kabaddi') {
      if (!roster.some((r) => r.role.toLowerCase().includes('raider'))) missingHints.push('Lead Raider');
      if (!roster.some((r) => r.role.toLowerCase().includes('corner'))) missingHints.push('Corner Defender');
    }
    return { total, target, roleCounts, missingHints };
  }, [roster, captainName, minRequiredPlayers, sport]);

  if (!isOpen) return null;

  const activeTheme = getProfileTheme(themeColor);
  const ActiveCrestIcon = CREST_PRESETS.find((c) => c.id === crestIcon)?.Icon || Shield;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 240;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
        setLogoUrl(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const addRegisteredMember = (p: any) => {
    const already = roster.some(
      (m) =>
        (p.userId && m.userId === p.userId) ||
        (p.athleteProfileId && m.athleteProfileId === p.athleteProfileId)
    );
    if (already) return;

    const nextMember = {
      userId: p.userId || null,
      athleteProfileId: p.athleteProfileId || null,
      usernameOrPhone: p.username || p.maskedPhone || 'registered',
      playerName: p.fullName,
      role: rolesForSport[roster.length % rolesForSport.length] || rolesForSport[0],
      jerseyNumber: p.jerseyNumber ? String(p.jerseyNumber) : String(roster.length + 1),
      photoUrl: p.photoUrl || null,
      isVerified: Boolean(p.isVerified),
      isStarter: roster.length < activeSportMeta.targetSize,
    };

    const nextRoster = [...roster, nextMember];
    setRoster(nextRoster);
    if (!captainName) setCaptainName(p.fullName);
    else if (!viceCaptainName && nextRoster.length >= 2) setViceCaptainName(p.fullName);
  };

  const addAllVisibleRegistered = () => {
    const toAdd: typeof roster = [];
    for (const p of lookupResults) {
      const already =
        roster.some(
          (m) =>
            (p.userId && m.userId === p.userId) ||
            (p.athleteProfileId && m.athleteProfileId === p.athleteProfileId)
        ) ||
        toAdd.some(
          (m) =>
            (p.userId && m.userId === p.userId) ||
            (p.athleteProfileId && m.athleteProfileId === p.athleteProfileId)
        );
      if (!already) {
        const nextIdx = roster.length + toAdd.length;
        toAdd.push({
          userId: p.userId || null,
          athleteProfileId: p.athleteProfileId || null,
          usernameOrPhone: p.username || p.maskedPhone || 'registered',
          playerName: p.fullName,
          role: rolesForSport[nextIdx % rolesForSport.length] || rolesForSport[0],
          jerseyNumber: p.jerseyNumber ? String(p.jerseyNumber) : String(nextIdx + 1),
          photoUrl: p.photoUrl || null,
          isVerified: Boolean(p.isVerified),
          isStarter: nextIdx < minRequiredPlayers,
        });
      }
    }
    if (toAdd.length > 0) {
      const merged = [...roster, ...toAdd];
      setRoster(merged);
      if (!captainName) setCaptainName(merged[0].playerName);
      if (!viceCaptainName && merged.length >= 2) setViceCaptainName(merged[1].playerName);
    }
  };

  const buildInviteLink = (phoneDigits: string, playerName: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams({
      phone: phoneDigits,
      name: playerName,
      sport,
      team: name.trim() || 'Our Sports Ghuru Team',
    });
    return `${origin}/register?${params.toString()}`;
  };

  const addPhoneInvitePlayer = () => {
    setError(null);
    if (inviteName.trim().length < 2) {
      setError('Enter the invited player’s full name (at least 2 characters).');
      return;
    }
    const phoneCheck = validateIndianMobile(invitePhone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Enter a valid 10-digit mobile phone number to invite the player.');
      return;
    }
    const digits = phoneCheck.digits;
    const duplicate = roster.some(
      (m) => m.usernameOrPhone === digits || m.playerName.toLowerCase() === inviteName.trim().toLowerCase()
    );
    if (duplicate) {
      setError('This player or phone number is already in your squad.');
      return;
    }
    const nextMember = {
      userId: null,
      athleteProfileId: null,
      usernameOrPhone: digits,
      playerName: inviteName.trim(),
      role: inviteRole || rolesForSport[roster.length % rolesForSport.length] || rolesForSport[0],
      jerseyNumber: String(roster.length + 1),
      photoUrl: null,
      isVerified: false,
      isStarter: roster.length < minRequiredPlayers,
      isPhoneInvite: true,
    };
    const nextRoster = [...roster, nextMember];
    setRoster(nextRoster);
    if (!captainName) setCaptainName(nextMember.playerName);
    setInviteName('');
    setInvitePhone('');
  };

  const sendWhatsAppInvite = (phoneDigits: string, playerName: string) => {
    const url = buildInviteLink(phoneDigits, playerName);
    const msg = `🏆 Hey ${playerName}! You've been added to *${name || 'our team'}* (${sport}) on Sports Ghuru!\nJoin matches & claim your player scorecard + profile anytime (even after the match):\n👉 ${url}`;
    window.open(`https://wa.me/91${phoneDigits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const removeMember = (idx: number) => {
    const removed = roster[idx];
    const next = roster.filter((_, i) => i !== idx);
    setRoster(next);
    if (removed && captainName === removed.playerName) {
      setCaptainName(next[0]?.playerName || '');
    }
    if (removed && viceCaptainName === removed.playerName) {
      setViceCaptainName('');
    }
  };

  const getSportSummaryChips = (): string[] => {
    if (sport === 'Cricket') {
      return [
        sportDetails.formatPreference || 'T20',
        sportDetails.ballType || 'White Leather',
        sportDetails.pitchPreference || 'Balanced Track',
      ];
    }
    if (sport === 'Football') {
      return [
        sportDetails.matchFormat || '11v11 Full Pitch',
        sportDetails.formation || '4-3-3',
        sportDetails.playingStyle || 'High Press',
      ];
    }
    if (sport === 'Basketball') {
      return [
        sportDetails.courtFormat || '5v5 Full Court',
        sportDetails.playSystem || 'Pace & Space',
        sportDetails.defensiveScheme || 'Man-to-Man',
      ];
    }
    if (sport === 'Volleyball') {
      return [
        sportDetails.courtFormat || '6v6 Indoor',
        sportDetails.rotationSystem || '5-1',
        sportDetails.serveStrategy || 'Jump Float',
      ];
    }
    if (sport === 'Kabaddi') {
      return [
        sportDetails.matType || 'Synthetic Mat',
        sportDetails.weightCategory || 'Open',
        sportDetails.raidStrategy || 'Do-or-Die',
      ];
    }
    return [
      sportDetails.tieFormat || 'Singles + Doubles',
      sportDetails.courtSurface || 'Synthetic',
      sportDetails.playStyle || 'All-Court',
    ];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const cleanCode = shortCode.trim().toUpperCase();
    if (cleanName.length < 2) {
      setError('Team Name is required (at least 2 characters).');
      setStep(1);
      return;
    }
    if (cleanCode.length < 2 || cleanCode.length > 6) {
      setError('Short Code must be 2 to 6 characters (e.g. CSK, MRC).');
      setStep(1);
      return;
    }
    if (roster.length < minRequiredPlayers) {
      setError(
        `${sport} requires a minimum of ${minRequiredPlayers} players (add registered athletes or invite teammates by phone). Currently added: ${roster.length}/${minRequiredPlayers}.`
      );
      setStep(3);
      return;
    }

    if (captainName && viceCaptainName && captainName.trim().toLowerCase() === viceCaptainName.trim().toLowerCase()) {
      setError('Captain and Vice-Captain must be two different players.');
      setStep(3);
      return;
    }

    const rosterNamesLower = new Set(roster.map((r) => r.playerName.trim().toLowerCase()));
    const resolvedCaptain =
      captainName && rosterNamesLower.has(captainName.trim().toLowerCase())
        ? captainName.trim()
        : roster[0]?.playerName || null;
    const resolvedViceCaptain =
      viceCaptainName &&
      rosterNamesLower.has(viceCaptainName.trim().toLowerCase()) &&
      (!resolvedCaptain || viceCaptainName.trim().toLowerCase() !== resolvedCaptain.toLowerCase())
        ? viceCaptainName.trim()
        : null;

    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        shortCode: cleanCode,
        sport,
        city: city.trim() || 'Chennai',
        homeGround: homeGround.trim() || null,
        motto: motto.trim() || null,
        logoUrl: logoUrl || null,
        themeColor,
        captainName: resolvedCaptain,
        viceCaptainName: resolvedViceCaptain,
        coachName: coachName.trim() || null,
        requireRegisteredMembers: true,
        sportDetails: {
          ...sportDetails,
          crestIcon,
          jerseyPattern,
          ageDivision,
          teamTier,
          joinPolicy,
          viceCaptainName: resolvedViceCaptain,
          coachName: coachName.trim() || null,
          starterCount: roster.filter((r) => r.isStarter).length,
          summaryChips: getSportSummaryChips(),
        },
        roster: roster.map((r) => {
          const parsedJersey = r.jerseyNumber ? Number(r.jerseyNumber) : null;
          return {
            playerName: r.playerName.trim(),
            role: r.role,
            jerseyNumber: parsedJersey && Number.isInteger(parsedJersey) ? parsedJersey : null,
            athleteProfileId: r.athleteProfileId || null,
            userId: r.userId || null,
            usernameOrPhone: r.usernameOrPhone || null,
            isPhoneInvite: Boolean(r.isPhoneInvite),
          };
        }),
      };

      const res = await api.post('/matches/teams', payload);
      if (res.data.success) {
        onCreated(res.data.data);
        onClose();
      }
    } catch (err: any) {
      const apiErr = err.response?.data?.error;
      const detailsMsg =
        Array.isArray(apiErr?.details) && apiErr.details.length > 0
          ? apiErr.details
              .map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`)
              .join(' • ')
          : '';
      setError(
        detailsMsg ||
          apiErr?.message ||
          err.response?.data?.message ||
          'Could not create team. Please check fields.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-6xl bg-slate-900 border-t sm:border border-slate-700/80 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[96dvh] sm:max-h-[92vh]">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-800 bg-slate-950/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-white text-base sm:text-lg leading-tight truncate">
                Team Franchise Studio
              </h2>
              <p className="text-[12px] sm:text-sm text-slate-300 truncate">
                Build your {sport} identity, crest, tactics &amp; verified squad.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Team Studio"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* High-Visibility Responsive Stepper */}
        <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 shrink-0">
          {[
            { id: 1, shortLabel: '1. Team & Kit', fullLabel: '1. Brand, Kit & Tier', icon: Shield },
            { id: 2, shortLabel: '2. Tactics', fullLabel: `2. ${sport} Tactics`, icon: Trophy },
            { id: 3, shortLabel: `3. Squad (${roster.length})`, fullLabel: `3. Squad (${roster.length}/${minRequiredPlayers})`, icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = step === item.id;
            const done = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id as 1 | 2 | 3)}
                className={`min-h-[46px] py-2.5 px-2 sm:px-3 flex items-center justify-center gap-1.5 text-[12px] sm:text-sm font-black border-b-2 transition-colors ${
                  active
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-500/12'
                    : done
                    ? 'border-emerald-600/60 text-slate-200'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="sm:hidden truncate">{item.shortLabel}</span>
                <span className="hidden sm:inline truncate">{item.fullLabel}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mx-4 sm:mx-6 mt-3 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/45 text-rose-200 text-sm font-bold shrink-0">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* LEFT WORKSPACE (7 cols) */}
              <div className="lg:col-span-7 space-y-5 text-sm">
                {/* Mobile High-Priority Live Team Identity Strip */}
                <div
                  className="lg:hidden rounded-2xl border border-l-4 bg-slate-950 p-3.5 flex items-center justify-between gap-3"
                  style={{
                    borderColor: `${activeTheme.borderHex}66`,
                    borderLeftColor: activeTheme.accentHex,
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      style={{ borderColor: activeTheme.borderHex }}
                      className="w-12 h-12 rounded-2xl bg-slate-900 border-2 overflow-hidden flex items-center justify-center shrink-0"
                    >
                      {logoUrl ? (
                        <img src={logoUrl} alt="Team logo" className="w-full h-full object-cover" />
                      ) : (
                        <ActiveCrestIcon className="w-6 h-6" style={{ color: activeTheme.accentHex }} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                          {activeSportMeta.emoji} {sport}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-black text-white">
                          {shortCode || 'CODE'}
                        </span>
                      </div>
                      <div className="text-[16px] font-black text-white leading-tight truncate mt-0.5">
                        {name || 'Your Team Name'}
                      </div>
                      <div className="text-[12px] text-slate-300 truncate">
                        {captainName ? `Cap: ${captainName}` : city || 'Chennai'} · {squadChemistry.total}% Ready
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`px-2.5 py-1 rounded-xl text-[12px] font-black border ${
                        roster.length >= minRequiredPlayers
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                      }`}
                    >
                      {roster.length}/{minRequiredPlayers}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-semibold">Squad</div>
                  </div>
                </div>

                {/* STEP 1: BRAND, KIT & TIER */}
                {step === 1 && (
                  <div className="space-y-5">
                    {/* Sport Selector Cards */}
                    <div>
                      <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-2">
                        Choose Team Sport *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {Object.entries(SPORT_META).map(([sKey, meta]) => {
                          const active = sport === sKey;
                          return (
                            <button
                              key={sKey}
                              type="button"
                              onClick={() => handleSportChange(sKey)}
                              className={`min-h-[56px] p-3 rounded-2xl border text-left transition-all ${
                                active
                                  ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-sm shadow-emerald-500/20'
                                  : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-2xl leading-none">{meta.emoji}</span>
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                                    active
                                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                      : 'border-slate-600'
                                  }`}
                                >
                                  {active && <Check className="w-3.5 h-3.5" />}
                                </span>
                              </div>
                              <div className="font-black text-sm text-white leading-tight">{sKey}</div>
                              <div className="text-[12px] text-slate-300 mt-0.5 leading-snug">{meta.squadHint}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Logo + Crest + Jersey Studio */}
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            style={{ borderColor: activeTheme.borderHex }}
                            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900 border-2 overflow-hidden flex items-center justify-center shrink-0"
                          >
                            {logoUrl ? (
                              <img src={logoUrl} alt="Team logo" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                            ) : (
                              <ActiveCrestIcon className="w-7 h-7" style={{ color: activeTheme.accentHex }} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-white text-sm sm:text-base">Team Crest &amp; Match Kit</div>
                            <p className="text-[13px] text-slate-300 leading-snug">
                              Upload logo or pick a crest emblem &amp; jersey pattern.
                            </p>
                          </div>
                        </div>
                        <label className="cursor-pointer min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 border border-slate-700">
                          <Upload className="w-4 h-4 text-emerald-400" />
                          <span>{logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                          <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
                        <div>
                          <span className="block text-[12px] font-black uppercase tracking-wider text-slate-200 mb-2">
                            Fallback Crest Emblem
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {CREST_PRESETS.map(({ id, label, Icon }) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  setCrestIcon(id);
                                  setLogoUrl('');
                                }}
                                title={label}
                                aria-label={label}
                                className={`min-h-[44px] min-w-[44px] p-2.5 rounded-xl border inline-flex items-center justify-center ${
                                  !logoUrl && crestIcon === id
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:text-white'
                                }`}
                              >
                                <Icon className="w-5 h-5" />
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="block text-[12px] font-black uppercase tracking-wider text-slate-200 mb-2">
                            Kit Jersey Pattern
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {JERSEY_PATTERNS.map((jp) => (
                              <button
                                key={jp.id}
                                type="button"
                                onClick={() => setJerseyPattern(jp.id)}
                                className={`min-h-[44px] px-3 py-2 rounded-xl text-[13px] font-bold border ${
                                  jerseyPattern === jp.id
                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                    : 'bg-slate-900 border-slate-700 text-slate-200'
                                }`}
                              >
                                {jp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Core Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="sm:col-span-2">
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Team Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Anna Nagar Super Strikers"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (!shortCode) {
                              const auto = e.target.value
                                .split(/\s+/)
                                .map((w) => w[0])
                                .join('')
                                .toUpperCase()
                                .slice(0, 4);
                              if (auto.length >= 2) setShortCode(auto);
                            }
                          }}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Short Code *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          placeholder="ANSS"
                          value={shortCode}
                          onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white font-black uppercase placeholder:text-slate-400"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Team Motto / War Cry
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Fearless Cricket, Brotherhood First"
                          value={motto}
                          onChange={(e) => setMotto(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">City</label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Home Ground / Arena
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Chepauk Turf"
                          value={homeGround}
                          onChange={(e) => setHomeGround(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Head Coach / Manager
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Coach Ravi Kumar"
                          value={coachName}
                          onChange={(e) => setCoachName(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    {/* Division, Level & Recruitment Policy */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Age / Division
                        </label>
                        <select
                          value={ageDivision}
                          onChange={(e) => setAgeDivision(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[15px] text-white"
                        >
                          <option value="Open / Senior">Open / Senior</option>
                          <option value="U-23">Under-23</option>
                          <option value="U-19">Under-19</option>
                          <option value="U-16">Under-16</option>
                          <option value="Women's League">Women&apos;s League</option>
                          <option value="Corporate / Weekend">Corporate / Weekend</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Competition Tier
                        </label>
                        <select
                          value={teamTier}
                          onChange={(e) => setTeamTier(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[15px] text-white"
                        >
                          <option value="Grassroots">Grassroots</option>
                          <option value="Club / District">Club / District</option>
                          <option value="State / Semi-Pro">State / Semi-Pro</option>
                          <option value="Pro Franchise">Pro Franchise</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[13px] sm:text-sm font-bold text-slate-100 mb-1.5">
                          Join Policy
                        </label>
                        <select
                          value={joinPolicy}
                          onChange={(e) => setJoinPolicy(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[15px] text-white"
                        >
                          <option value="Verified Athletes Only">Verified Athletes Only</option>
                          <option value="Invite Only">Invite Only</option>
                          <option value="Open Tryouts">Open Tryouts</option>
                        </select>
                      </div>
                    </div>

                    {/* Theme Selector (Responsive 2-col on mobile so labels never crush) */}
                    <div>
                      <label className="flex items-center gap-1.5 text-[13px] sm:text-sm font-bold text-slate-100 mb-2">
                        <Palette className="w-4 h-4 text-cyan-400" /> Franchise Colorway
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                        {PROFILE_THEMES.map((t) => {
                          const picked = themeColor === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setThemeColor(t.id)}
                              style={{
                                borderColor: picked ? '#ffffff' : t.borderHex,
                              }}
                              className="min-h-[48px] p-2.5 rounded-xl border-2 bg-slate-950 text-left flex items-center gap-2 transition-all"
                            >
                              <span
                                className="w-5 h-5 rounded-full shrink-0 border border-white/40"
                                style={{ background: t.swatchCss }}
                              />
                              <span className="text-[13px] font-extrabold text-white leading-tight break-words">
                                {t.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: SPORT-SPECIFIC TACTICAL BOARD */}
                {step === 2 && (
                  <SportTacticalBoard
                    sport={sport}
                    sportDetails={sportDetails}
                    onChange={setSportDetails}
                    accentHex={activeTheme.accentHex}
                  />
                )}

                {/* STEP 3: REGISTERED SQUAD BUILDER, PHONE INVITE & CHEMISTRY */}
                {step === 3 && (
                  <div className="space-y-4">
                    {/* Minimum Squad Requirement Progress Banner */}
                    <div
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        roster.length >= minRequiredPlayers
                          ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-100'
                          : 'bg-amber-500/12 border-amber-500/45 text-amber-100'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-black text-white">
                          {sport} Squad: {roster.length} / {minRequiredPlayers} players
                        </div>
                        {roster.length < minRequiredPlayers && (
                          <div className="text-[13px] text-amber-200">
                            Add {minRequiredPlayers - roster.length} more via Directory or Phone Invite
                          </div>
                        )}
                        {squadChemistry.missingHints.length > 0 && (
                          <div className="text-[12px] text-slate-200">
                            Suggested roles: {squadChemistry.missingHints.join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowInviteForm((v) => !v)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[13px] inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>{showInviteForm ? 'Hide Phone Invite' : 'Invite by Phone'}</span>
                      </button>
                    </div>

                    {/* Invite Unregistered Player via Phone Number */}
                    {showInviteForm && (
                      <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <div className="font-black text-amber-300 text-sm flex items-center gap-1.5">
                            <Phone className="w-4 h-4" /> Invite Teammate by Phone
                          </div>
                          <span className="text-[12px] text-slate-300">Auto-links after match</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            placeholder="Player Full Name *"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-white text-[15px] placeholder:text-slate-400"
                          />
                          <div className="relative">
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              placeholder="10-digit Mobile *"
                              value={invitePhone}
                              onPaste={(e) => {
                                e.preventDefault();
                                setInvitePhone(sanitizeMobileDigits(e.clipboardData.getData('text')));
                              }}
                              onChange={(e) => setInvitePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                              className={`w-full min-h-[44px] bg-slate-900 border rounded-xl pl-3.5 pr-14 py-2 text-white text-[15px] font-bold placeholder:text-slate-400 ${
                                invitePhone.length === 10 && validateIndianMobile(invitePhone).valid
                                  ? 'border-emerald-500/70'
                                  : invitePhone.length === 10
                                  ? 'border-red-500/80'
                                  : 'border-slate-700'
                              }`}
                            />
                            <span
                              className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-black tabular-nums ${
                                invitePhone.length === 10 && validateIndianMobile(invitePhone).valid
                                  ? 'text-emerald-400'
                                  : invitePhone.length === 10
                                  ? 'text-red-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {invitePhone.length}/10
                            </span>
                          </div>
                          <select
                            value={inviteRole || rolesForSport[0]}
                            onChange={(e) => setInviteRole(e.target.value)}
                            className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-white text-[15px]"
                          >
                            {rolesForSport.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <span className="text-[12px] text-slate-300">
                            Match stats &amp; team membership link automatically when they register!
                          </span>
                          <button
                            type="button"
                            onClick={addPhoneInvitePlayer}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <Plus className="w-4 h-4" /> Add &amp; Invite
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <label className="text-sm font-black text-emerald-300 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 shrink-0" /> Registered Athletes Directory
                        </label>
                        {lookupResults.length > 0 && (
                          <button
                            type="button"
                            onClick={addAllVisibleRegistered}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[13px] font-black"
                          >
                            + Add All ({lookupResults.length})
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          placeholder="Search by phone, name, username or Athlete ID..."
                          value={lookupQuery}
                          onChange={(e) => setLookupQuery(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-xl pl-10 pr-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-400"
                        />
                      </div>

                      {searching && <div className="text-sm text-slate-300">Searching registered athletes...</div>}

                      {lookupResults.length > 0 && (
                        <div className="max-h-56 overflow-y-auto divide-y divide-slate-800 border border-slate-700/80 rounded-xl bg-slate-900">
                          {lookupResults.map((p, idx) => {
                            const added = roster.some(
                              (m) =>
                                (p.userId && m.userId === p.userId) ||
                                (p.athleteProfileId && m.athleteProfileId === p.athleteProfileId)
                            );
                            return (
                              <div key={p.userId || p.athleteProfileId || idx} className="p-3 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-xl bg-slate-800 overflow-hidden flex items-center justify-center shrink-0 text-sm font-black text-emerald-300">
                                    {p.photoUrl ? (
                                      <img src={p.photoUrl} alt={p.fullName} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                    ) : (
                                      p.fullName?.slice(0, 2).toUpperCase()
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                                      <span>{p.fullName}</span>
                                      {p.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />}
                                    </div>
                                    <div className="text-[12px] text-slate-300 truncate">
                                      @{p.username} • {p.maskedPhone} {p.athleteCode ? `• ${p.athleteCode}` : ''}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={added}
                                  onClick={() => addRegisteredMember(p)}
                                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-black text-[13px] shrink-0 ${
                                    added
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                  }`}
                                >
                                  {added ? <Check className="w-4 h-4" /> : <span className="flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add</span>}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Squad Roster List */}
                    <div className="space-y-2.5">
                      <div className="text-sm font-bold text-slate-100 flex items-center justify-between flex-wrap gap-2">
                        <span>
                          Selected Squad ({roster.length}/{squadChemistry.target} {sport} target)
                        </span>
                        <div className="flex items-center gap-3 text-[13px]">
                          {captainName && <span className="text-amber-300 font-bold">C: {captainName}</span>}
                          {viceCaptainName && <span className="text-cyan-300 font-bold">VC: {viceCaptainName}</span>}
                        </div>
                      </div>

                      {roster.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-slate-950 border border-dashed border-slate-700 text-center text-sm text-slate-300">
                          Select registered Sports Ghuru athletes above to build your {sport} squad.
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                          {roster.map((m, idx) => {
                            const isCap = captainName === m.playerName;
                            const isVC = viceCaptainName === m.playerName;
                            return (
                              <div
                                key={idx}
                                className="p-3 rounded-2xl bg-slate-950 border border-slate-700/80 space-y-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-8 h-8 rounded-xl bg-slate-800 text-white font-black text-xs flex items-center justify-center shrink-0">
                                      #{m.jerseyNumber || idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="font-extrabold text-[15px] text-white truncate flex items-center gap-1.5">
                                        <span className="truncate">{m.playerName}</span>
                                        {m.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />}
                                        {m.isPhoneInvite && (
                                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-black shrink-0">
                                            INVITED
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[12px] text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                        <span>{m.isPhoneInvite ? `Phone: ******${m.usernameOrPhone.slice(-4)}` : `@${m.usernameOrPhone}`}</span>
                                        {m.isPhoneInvite && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => sendWhatsAppInvite(m.usernameOrPhone, m.playerName)}
                                              className="text-emerald-400 hover:underline font-bold inline-flex items-center gap-1"
                                            >
                                              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Invite
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard?.writeText(buildInviteLink(m.usernameOrPhone, m.playerName));
                                                setCopiedInvite(m.usernameOrPhone);
                                                setTimeout(() => setCopiedInvite(null), 2000);
                                              }}
                                              className="text-cyan-400 hover:underline font-bold inline-flex items-center gap-1"
                                            >
                                              <Copy className="w-3.5 h-3.5" /> {copiedInvite === m.usernameOrPhone ? 'Copied!' : 'Copy Link'}
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeMember(idx)}
                                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15 shrink-0"
                                    title="Remove Player"
                                    aria-label={`Remove ${m.playerName}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={m.role}
                                    onChange={(e) => {
                                      const next = [...roster];
                                      next[idx].role = e.target.value;
                                      setRoster(next);
                                    }}
                                    className="flex-1 min-w-[130px] min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-[13px] text-white font-semibold"
                                  >
                                    {rolesForSport.map((r) => (
                                      <option key={r} value={r}>{r}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    min={0}
                                    max={999}
                                    value={m.jerseyNumber}
                                    onChange={(e) => {
                                      const next = [...roster];
                                      next[idx].jerseyNumber = e.target.value;
                                      setRoster(next);
                                    }}
                                    className="w-16 min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-center text-[13px] text-white font-bold"
                                    title="Jersey #"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...roster];
                                      next[idx].isStarter = !next[idx].isStarter;
                                      setRoster(next);
                                    }}
                                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[12px] font-black border ${
                                      m.isStarter
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                                        : 'bg-slate-900 text-slate-300 border-slate-700'
                                    }`}
                                    title="Toggle Starter vs Substitute"
                                  >
                                    {m.isStarter ? 'XI' : 'SUB'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCaptainName(m.playerName);
                                      if (viceCaptainName === m.playerName) setViceCaptainName('');
                                    }}
                                    title="Set Captain"
                                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[12px] font-black border inline-flex items-center gap-1 ${
                                      isCap
                                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                                        : 'bg-slate-900 text-slate-200 border-slate-700 hover:text-white'
                                    }`}
                                  >
                                    <Crown className="w-3.5 h-3.5" />C
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setViceCaptainName((prev) => (prev === m.playerName ? '' : m.playerName));
                                      if (captainName === m.playerName) setCaptainName('');
                                    }}
                                    title="Set Vice-Captain"
                                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[12px] font-black border ${
                                      isVC
                                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                        : 'bg-slate-900 text-slate-200 border-slate-700 hover:text-white'
                                    }`}
                                  >
                                    VC
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT LIVE FRANCHISE CARD + CHEMISTRY PREVIEW (5 cols, desktop sticky) */}
              <div className="lg:col-span-5 space-y-4">
                <div className="text-[13px] font-black uppercase tracking-wider text-emerald-400 flex items-center justify-between">
                  <span>Live Franchise Card</span>
                  <span className="text-slate-300 font-semibold">{teamTier}</span>
                </div>

                <div
                  style={{
                    background: activeTheme.cardCss,
                    borderColor: activeTheme.borderHex,
                    boxShadow: `0 20px 45px -15px ${activeTheme.borderHex}55`,
                  }}
                  className="relative rounded-3xl border-2 p-5 text-white overflow-hidden"
                >
                  {/* Contrast-protecting dark scrim so team details stay 100% readable */}
                  <div className="pointer-events-none absolute inset-0 bg-slate-950/35" />

                  {/* Jersey Pattern Overlay */}
                  {jerseyPattern === 'stripes' && (
                    <div
                      className="pointer-events-none absolute inset-0 opacity-10"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #fff 0, #fff 12px, transparent 12px, transparent 28px)',
                      }}
                    />
                  )}
                  {jerseyPattern === 'sash' && (
                    <div
                      className="pointer-events-none absolute -right-10 -top-10 w-40 h-[140%] rotate-12 opacity-15"
                      style={{ background: activeTheme.accentHex }}
                    />
                  )}

                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-2xl bg-slate-950/80 border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                        {logoUrl ? (
                          <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                        ) : (
                          <ActiveCrestIcon className="w-7 h-7" style={{ color: activeTheme.accentHex }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-slate-950/65 border border-white/15">
                            {activeSportMeta.emoji} {sport}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-950/55 text-slate-100">
                            {ageDivision}
                          </span>
                        </div>
                        <h3 className="font-black text-xl leading-tight mt-1.5 text-white drop-shadow-sm break-words">
                          {name || 'Your Team Name'}
                        </h3>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/70 border border-white/20 font-black text-xs tracking-wider shrink-0">
                      {shortCode || 'CODE'}
                    </span>
                  </div>

                  <p className="relative z-10 text-sm italic text-slate-100 mt-3 min-h-[1.25rem]">
                    {motto ? `"${motto}"` : '"Add your team motto or war cry"'}
                  </p>

                  <div className="relative z-10 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-slate-100">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 opacity-90" /> {homeGround ? `${homeGround}, ` : ''}{city || 'Chennai'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Shirt className="w-3.5 h-3.5 opacity-90" /> {JERSEY_PATTERNS.find((j) => j.id === jerseyPattern)?.label}
                    </span>
                  </div>

                  {/* Tactical Chips */}
                  <div className="relative z-10 mt-4 pt-3 border-t border-white/20 flex flex-wrap gap-1.5">
                    {getSportSummaryChips().map((chip) => (
                      <span
                        key={chip}
                        className="px-2.5 py-1 rounded-full bg-slate-950/60 border border-white/15 text-xs font-bold text-white"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>

                  {/* Squad Readiness / Chemistry Meter */}
                  <div className="relative z-10 mt-4 pt-3 border-t border-white/20 space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-bold flex items-center gap-1 text-white">
                        <Star className="w-4 h-4 text-amber-300" /> Squad Chemistry
                      </span>
                      <span className="font-black text-emerald-300">
                        {squadChemistry.total}% ({roster.length}/{squadChemistry.target})
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-950/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                        style={{ width: `${squadChemistry.total}%` }}
                      />
                    </div>
                    {Object.keys(squadChemistry.roleCounts).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.entries(squadChemistry.roleCounts).map(([rName, cnt]) => (
                          <span key={rName} className="text-xs px-2 py-0.5 rounded bg-slate-950/65 text-slate-100 font-semibold">
                            {rName}: {cnt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Captain & Roster Preview */}
                  <div className="relative z-10 mt-3 pt-3 border-t border-white/20 flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-bold flex items-center gap-1 text-white truncate">
                      <Crown className="w-4 h-4 text-amber-300 shrink-0" /> {captainName || 'Captain TBD'}
                    </span>
                    <span className="text-slate-100 flex items-center gap-1 shrink-0">
                      <Award className="w-4 h-4 text-cyan-300 shrink-0" /> {joinPolicy}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Mobile-Friendly Navigation Footer */}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-950/95 shrink-0">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold"
              >
                ← Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as 2 | 3)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black"
              >
                Next: {step === 1 ? `${sport} Tactics` : 'Squad'} →
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-sm font-black disabled:opacity-60"
              >
                {saving ? 'Creating Team...' : 'Launch Team Franchise'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
