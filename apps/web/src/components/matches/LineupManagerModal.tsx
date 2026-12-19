import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { PlayerAvatar } from '../ui/PlayerAvatar.js';
import { PlayerQuickProfileModal } from './PlayerQuickProfileModal.js';
import { InteractiveFormationBuilder } from './InteractiveFormationBuilder.js';
import { sanitizeMobileDigits, validateIndianMobile } from '@sports-ghuru/shared';
import { AlertTriangle, CheckCircle2, Eye, MessageCircle, Phone, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import { defaultTossDecision, tossOptionsForSport } from '../../lib/toss.js';

interface LineupEntry {
  playerName: string;
  athleteProfileId?: string | null;
  userId?: string | null;
  usernameOrPhone?: string | null;
  jerseyNumber?: number | null;
  photoUrl?: string | null;
  shareSlug?: string | null;
  athleteCode?: string | null;
  isVerified?: boolean;
  role: string;
  isCaptain: boolean;
  isViceCaptain: boolean;
  isWicketkeeper: boolean;
  isLibero: boolean;
  lineupStatus: 'STARTING' | 'SUBSTITUTE' | 'INELIGIBLE';
  positionOrder: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  match: any;
  onConfirmed: (updatedMatch: any) => void;
}

function getDefaultStarterCount(match: any): number {
  const snap = match?.ruleSnapshot || match?.rulesConfig || {};
  if (snap.playersPerSide) return Number(snap.playersPerSide);
  if (snap.playersOnCourt) return Number(snap.playersOnCourt);
  if (snap.startersCount) return Number(snap.startersCount);
  const s = match?.sport;
  if (s === 'Cricket' || s === 'Football') return 11;
  if (s === 'Kabaddi') return 7;
  if (s === 'Volleyball') return 6;
  if (s === 'Basketball') return 5;
  return (match?.format || '').toLowerCase().includes('double') ? 2 : 1;
}

function buildInitialLineup(match: any, side: 'TEAM1' | 'TEAM2', starterTarget: number): LineupEntry[] {
  const existing = (match?.lineups || []).filter((l: any) => l.teamSide === side);
  if (existing.length > 0) {
    return existing
      .sort((a: any, b: any) => (a.positionOrder ?? 0) - (b.positionOrder ?? 0))
      .map((l: any, idx: number) => ({
        playerName: l.playerName,
        athleteProfileId: l.athleteProfileId || null,
        userId: l.userId || null,
        usernameOrPhone: l.usernameOrPhone || null,
        jerseyNumber: l.jerseyNumber ?? null,
        photoUrl: l.photoUrl || null,
        shareSlug: l.shareSlug || null,
        athleteCode: l.athleteCode || null,
        isVerified: Boolean(l.isVerified),
        role: l.role || 'Player',
        isCaptain: Boolean(l.isCaptain),
        isViceCaptain: Boolean(l.isViceCaptain),
        isWicketkeeper: Boolean(l.isWicketkeeper),
        isLibero: Boolean(l.isLibero),
        lineupStatus: l.lineupStatus === 'SUBSTITUTE' ? 'SUBSTITUTE' : l.lineupStatus === 'INELIGIBLE' ? 'INELIGIBLE' : 'STARTING',
        positionOrder: idx,
      }));
  }

  const rc = match?.rulesConfig || {};
  const roster: any[] = side === 'TEAM1' ? rc.team1Roster || [] : rc.team2Roster || [];
  const cap = side === 'TEAM1' ? rc.team1Captain : rc.team2Captain;
  const vc = side === 'TEAM1' ? rc.team1ViceCaptain : rc.team2ViceCaptain;

  return roster.map((r: any, idx: number) => {
    const roleStr = String(r.role || 'Player');
    const isGK = match?.sport === 'Football' && roleStr.toLowerCase().includes('goal');
    return {
      playerName: r.playerName,
      athleteProfileId: r.athleteProfileId || null,
      userId: r.userId || null,
      usernameOrPhone: r.usernameOrPhone || null,
      jerseyNumber: r.jerseyNumber ? Number(r.jerseyNumber) : null,
      photoUrl: r.photoUrl || null,
      shareSlug: r.shareSlug || null,
      athleteCode: r.athleteCode || null,
      isVerified: Boolean(r.isVerified),
      role: isGK ? 'Goalkeeper' : roleStr,
      isCaptain: Boolean(r.isCaptain || (cap && cap === r.playerName) || idx === 0),
      isViceCaptain: Boolean(r.isViceCaptain || (vc && vc === r.playerName)),
      isWicketkeeper: Boolean(r.isWicketkeeper || roleStr.toLowerCase().includes('keeper')),
      isLibero: Boolean(r.isLibero || roleStr.toLowerCase().includes('libero')),
      lineupStatus: idx < starterTarget ? 'STARTING' : 'SUBSTITUTE',
      positionOrder: idx,
    };
  });
}

export const LineupManagerModal: React.FC<Props> = ({ isOpen, onClose, match, onConfirmed }) => {
  const starterTarget = getDefaultStarterCount(match);
  const [activeSide, setActiveSide] = useState<'TEAM1' | 'TEAM2'>('TEAM1');
  const [team1Lineup, setTeam1Lineup] = useState<LineupEntry[]>([]);
  const [team2Lineup, setTeam2Lineup] = useState<LineupEntry[]>([]);
  const [tossWinner, setTossWinner] = useState<string>(match?.tossWinner || '');
  const [tossDecision, setTossDecision] = useState<string>(match?.tossDecision || defaultTossDecision(match?.sport));
  const [playerQuery, setPlayerQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [manualName, setManualName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteJersey, setInviteJersey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  const [previewPlayer, setPreviewPlayer] = useState<any | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'formation'>('list');
  const [formationScheme, setFormationScheme] = useState<string>('4-3-3');

  useEffect(() => {
    if (!isOpen || !match) return;
    setTeam1Lineup(buildInitialLineup(match, 'TEAM1', starterTarget));
    setTeam2Lineup(buildInitialLineup(match, 'TEAM2', starterTarget));
    setTossWinner(match.tossWinner || '');
    setTossDecision(match.tossDecision || defaultTossDecision(match.sport));
    setError(null);
  }, [isOpen, match?.id]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const t = setTimeout(async () => {
      try {
        const res = await api.get(
          `/matches/players/lookup?sport=${encodeURIComponent(match.sport)}&q=${encodeURIComponent(playerQuery)}`
        );
        if (active && res.data.success) {
          setLookupResults(res.data.data || []);
        }
      } catch {
        // non-blocking search helper
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [isOpen, playerQuery, match?.sport]);

  if (!isOpen) return null;

  const currentList = activeSide === 'TEAM1' ? team1Lineup : team2Lineup;
  const setCurrentList = activeSide === 'TEAM1' ? setTeam1Lineup : setTeam2Lineup;
  const currentTeamName = activeSide === 'TEAM1' ? match.team1Name : match.team2Name;

  const t1Starters = team1Lineup.filter((p) => p.lineupStatus === 'STARTING').length;
  const t2Starters = team2Lineup.filter((p) => p.lineupStatus === 'STARTING').length;

  const updatePlayer = (index: number, patch: Partial<LineupEntry>) => {
    setCurrentList((prev) =>
      prev.map((item, idx) => {
        if (patch.isCaptain && idx !== index) {
          return { ...item, isCaptain: false };
        }
        if (patch.isViceCaptain && idx !== index) {
          return { ...item, isViceCaptain: false };
        }
        if (patch.isWicketkeeper && idx !== index) {
          return { ...item, isWicketkeeper: false };
        }
        if (idx !== index) return item;
        const next = { ...item, ...patch };
        if (next.isCaptain && next.isViceCaptain) {
          if (patch.isCaptain) next.isViceCaptain = false;
          if (patch.isViceCaptain) next.isCaptain = false;
        }
        return next;
      })
    );
  };

  const addPlayer = (entry: Partial<LineupEntry> & { playerName: string }) => {
    const cleanName = entry.playerName.trim();
    if (!cleanName) return;
    if (
      team1Lineup.some((p) => p.playerName.toLowerCase() === cleanName.toLowerCase()) ||
      team2Lineup.some((p) => p.playerName.toLowerCase() === cleanName.toLowerCase())
    ) {
      setError({ code: 'DUPLICATE_PLAYER', message: `"${cleanName}" is already in a match squad.` });
      return;
    }
    setError(null);
    const activeStarterCount = currentList.filter((p) => p.lineupStatus === 'STARTING').length;
    setCurrentList((prev) => [
      ...prev,
      {
        playerName: cleanName,
        athleteProfileId: entry.athleteProfileId || null,
        userId: entry.userId || null,
        usernameOrPhone: entry.usernameOrPhone || null,
        jerseyNumber: entry.jerseyNumber ?? null,
        photoUrl: entry.photoUrl || null,
        shareSlug: entry.shareSlug || null,
        athleteCode: entry.athleteCode || null,
        isVerified: Boolean(entry.isVerified),
        role: entry.role || (match.sport === 'Football' && prev.length === 0 ? 'Goalkeeper' : 'Player'),
        isCaptain: prev.length === 0,
        isViceCaptain: false,
        isWicketkeeper: match.sport === 'Cricket' && prev.every((p) => !p.isWicketkeeper),
        isLibero: false,
        lineupStatus: activeStarterCount < starterTarget ? 'STARTING' : 'SUBSTITUTE',
        positionOrder: prev.length,
      },
    ]);
  };

  const removePlayer = (index: number) => {
    setCurrentList((prev) => prev.filter((_, idx) => idx !== index).map((p, i) => ({ ...p, positionOrder: i })));
  };

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post(`/matches/${match.id}/lineup/confirm`, {
        team1Lineup: team1Lineup.map((p, idx) => ({ ...p, positionOrder: idx })),
        team2Lineup: team2Lineup.map((p, idx) => ({ ...p, positionOrder: idx })),
        tossWinner: tossWinner || null,
        tossDecision: tossWinner ? tossDecision : null,
      });
      if (res.data.success) {
        onConfirmed(res.data.data);
        onClose();
      }
    } catch (err: any) {
      const errObj = err.response?.data?.error;
      setError({
        code: errObj?.code,
        message: errObj?.message || 'Lineup failed sport rule validation.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="animate-modal-spring bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Starting Lineup, Roles &amp; Toss Confirmation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {match.sport} • Required Starters per Side: <strong className="text-emerald-300">{starterTarget}</strong> • {match.ruleProfileType || 'OFFICIAL'} Rules
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
          {error && (
            <div className="bg-rose-950/75 border border-rose-500/60 rounded-2xl px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-rose-300 uppercase text-xs">
                  Lineup Rule Validation Failed {error.code ? `(${error.code})` : ''}
                </div>
                <div className="text-rose-100 font-semibold mt-0.5">{error.message}</div>
              </div>
            </div>
          )}

          {/* Team Selector */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setActiveSide('TEAM1')}
              className={`p-3 rounded-2xl border text-left transition ${
                activeSide === 'TEAM1' ? 'bg-emerald-500/15 border-emerald-500/60' : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="font-black text-white text-sm truncate">{match.team1Name}</div>
              <div className={`text-xs font-bold mt-0.5 ${t1Starters === starterTarget ? 'text-emerald-400' : 'text-amber-400'}`}>
                {t1Starters}/{starterTarget} Starters • {team1Lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').length} Bench
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveSide('TEAM2')}
              className={`p-3 rounded-2xl border text-left transition ${
                activeSide === 'TEAM2' ? 'bg-emerald-500/15 border-emerald-500/60' : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="font-black text-white text-sm truncate">{match.team2Name}</div>
              <div className={`text-xs font-bold mt-0.5 ${t2Starters === starterTarget ? 'text-emerald-400' : 'text-amber-400'}`}>
                {t2Starters}/{starterTarget} Starters • {team2Lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').length} Bench
              </div>
            </button>
          </div>

          {/* Add Player Strip */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-400" /> Add Player to {currentTeamName}
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Or quick add player name..."
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-white w-44"
                />
                <button
                  type="button"
                  onClick={() => {
                    addPlayer({ playerName: manualName });
                    setManualName('');
                  }}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
            {/* Invite Unregistered Player via Mobile Number */}
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black text-amber-300">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> Invite Player by Mobile Number (Claim Profile Later)
                </span>
                <span className="text-xs text-amber-200/80 font-semibold">
                  Exact 10-digit Indian mobile • WhatsApp / SMS invite
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Player Full Name *"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
                <div className="relative">
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={invitePhone}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData.getData('text');
                      setInvitePhone(sanitizeMobileDigits(pasted));
                    }}
                    onChange={(e) => setInvitePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit Mobile *"
                    className={`w-full bg-slate-900 border rounded-lg pl-2.5 pr-12 py-1.5 text-white font-bold tracking-wide ${
                      invitePhone.length === 10 && validateIndianMobile(invitePhone).valid
                        ? 'border-emerald-500/70'
                        : invitePhone.length > 0 && !validateIndianMobile(invitePhone).valid && invitePhone.length === 10
                        ? 'border-red-500/80'
                        : 'border-slate-700'
                    }`}
                  />
                  <span
                    className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs font-black tabular-nums ${
                      invitePhone.length === 10 && validateIndianMobile(invitePhone).valid
                        ? 'text-emerald-400'
                        : invitePhone.length === 10
                        ? 'text-red-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {invitePhone.length}/10
                  </span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={inviteJersey}
                  onChange={(e) => setInviteJersey(e.target.value)}
                  placeholder="Jersey # (optional)"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanName = inviteName.trim();
                    if (cleanName.length < 2) {
                      setError({
                        code: 'INVALID_INVITE_NAME',
                        message: 'Enter invited player full name (at least 2 characters).',
                      });
                      return;
                    }
                    const phoneCheck = validateIndianMobile(invitePhone);
                    if (!phoneCheck.valid) {
                      setError({
                        code: 'INVALID_INVITE_PHONE',
                        message: phoneCheck.error || 'Enter a valid 10-digit mobile number.',
                      });
                      return;
                    }
                    const duplicatePhone =
                      team1Lineup.some((p) => p.usernameOrPhone === phoneCheck.digits) ||
                      team2Lineup.some((p) => p.usernameOrPhone === phoneCheck.digits);
                    if (duplicatePhone) {
                      setError({
                        code: 'DUPLICATE_INVITE_PHONE',
                        message: `Mobile number ${phoneCheck.digits} is already assigned to another player in this match.`,
                      });
                      return;
                    }
                    addPlayer({
                      playerName: cleanName,
                      usernameOrPhone: phoneCheck.digits,
                      jerseyNumber: inviteJersey ? Number(inviteJersey) : null,
                      role: 'Invited Player',
                    });
                    setInviteName('');
                    setInvitePhone('');
                    setInviteJersey('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black inline-flex items-center justify-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Invite &amp; Add
                </button>
              </div>
            </div>

            <input
              type="text"
              value={playerQuery}
              onChange={(e) => setPlayerQuery(e.target.value)}
              placeholder="Search registered athletes by name, phone, or ID..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
            />
            {lookupResults.length > 0 && (
              <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto pr-1">
                {lookupResults.slice(0, 10).map((rp: any) => (
                  <button
                    key={rp.athleteProfileId || rp.userId || rp.fullName}
                    type="button"
                    onClick={() =>
                      addPlayer({
                        playerName: rp.fullName,
                        athleteProfileId: rp.athleteProfileId || null,
                        userId: rp.userId || null,
                        usernameOrPhone: rp.username || null,
                        jerseyNumber: rp.jerseyNumber || null,
                        photoUrl: rp.photoUrl || null,
                        shareSlug: rp.username || null,
                        athleteCode: rp.athleteCode || null,
                        isVerified: Boolean(rp.isVerified),
                        role: rp.playingPosition || 'Player',
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-500/20 border border-slate-700 hover:border-emerald-500/50 text-slate-200 font-bold inline-flex items-center gap-2 transition"
                  >
                    <PlayerAvatar
                      name={rp.fullName}
                      photoUrl={rp.photoUrl}
                      jerseyNumber={rp.jerseyNumber}
                      isVerified={rp.isVerified}
                      size="xs"
                    />
                    <span>+ {rp.fullName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Squad Role Assignment / Visual Formation Builder */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                  viewMode === 'list' ? 'bg-blue-600 text-white border-blue-500' : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                Role &amp; Eligibility List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('formation')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                  viewMode === 'formation' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                Visual Formation (Drag &amp; Drop)
              </button>
            </div>
            {match.sport === 'Football' && viewMode === 'formation' && (
              <select
                value={formationScheme}
                onChange={(e) => setFormationScheme(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1 text-xs font-bold text-white"
              >
                {['4-3-3', '4-4-2', '3-5-2', '4-2-3-1'].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            )}
          </div>

          {viewMode === 'formation' ? (
            <InteractiveFormationBuilder
              sport={match.sport}
              formation={formationScheme}
              players={currentList}
              onChangeOrder={(nextPlayers) => {
                if (activeSide === 'TEAM1') setTeam1Lineup(nextPlayers);
                else setTeam2Lineup(nextPlayers);
              }}
            />
          ) : (
          <div className="space-y-2">
            {currentList.length === 0 ? (
              <div className="p-6 text-center text-slate-400 bg-slate-950 border border-slate-800 rounded-2xl">
                No players in {currentTeamName} yet. Search registered athletes or add players above.
              </div>
            ) : (
              currentList.map((player, idx) => (
                <div
                  key={`${player.playerName}-${idx}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-[200px]">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-400 font-black flex items-center justify-center text-xs">
                      {match.sport === 'Volleyball' && player.lineupStatus === 'STARTING' ? `Z${idx + 1}` : idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPlayer(player)}
                      title="Inspect player profile"
                      className="shrink-0 hover:scale-105 transition-transform"
                    >
                      <PlayerAvatar
                        name={player.playerName}
                        photoUrl={player.photoUrl}
                        jerseyNumber={player.jerseyNumber}
                        isVerified={player.isVerified}
                        size="sm"
                        tone={activeSide === 'TEAM1' ? 'emerald' : 'amber'}
                      />
                    </button>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-white">{player.playerName}</span>
                        {player.usernameOrPhone && /^[6-9]\d{9}$/.test(player.usernameOrPhone) && !player.athleteProfileId && (
                          <a
                            href={`https://wa.me/91${player.usernameOrPhone}?text=${encodeURIComponent(
                              `Hi ${player.playerName}! You have been added to ${currentTeamName} for ${match.title} (${match.sport}) on Sports Ghuru. Claim your player profile & match stats here: ${window.location.origin}/register?phone=${encodeURIComponent(player.usernameOrPhone)}&name=${encodeURIComponent(player.playerName)}&sport=${encodeURIComponent(match.sport)}&team=${encodeURIComponent(currentTeamName)}`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black hover:bg-emerald-500/30"
                            title="Send WhatsApp invite to claim player profile"
                          >
                            <MessageCircle className="w-2.5 h-2.5" /> WA Invite (••••{player.usernameOrPhone.slice(-4)})
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewPlayer(player)}
                          className="text-slate-400 hover:text-cyan-300"
                          title="View Player Profile"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={player.role}
                        onChange={(e) => updatePlayer(idx, { role: e.target.value })}
                        className="text-xs bg-transparent text-slate-400 border-b border-slate-800 focus:border-emerald-500 outline-none w-32"
                        placeholder="Playing role"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={player.lineupStatus}
                      onChange={(e) => updatePlayer(idx, { lineupStatus: e.target.value as any })}
                      className={`px-2 py-1 rounded-lg text-xs font-black border ${
                        player.lineupStatus === 'STARTING'
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : player.lineupStatus === 'SUBSTITUTE'
                          ? 'bg-blue-500/15 border-blue-500/35 text-blue-300'
                          : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      }`}
                    >
                      <option value="STARTING">STARTING</option>
                      <option value="SUBSTITUTE">SUBSTITUTE</option>
                      <option value="INELIGIBLE">INELIGIBLE</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => updatePlayer(idx, { isCaptain: !player.isCaptain })}
                      className={`px-2 py-1 rounded-lg text-xs font-black border ${
                        player.isCaptain ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}
                    >
                      C
                    </button>

                    <button
                      type="button"
                      onClick={() => updatePlayer(idx, { isViceCaptain: !player.isViceCaptain })}
                      className={`px-2 py-1 rounded-lg text-xs font-black border ${
                        player.isViceCaptain ? 'bg-cyan-400 text-slate-950 border-cyan-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}
                    >
                      VC
                    </button>

                    {match.sport === 'Cricket' && (
                      <button
                        type="button"
                        onClick={() => updatePlayer(idx, { isWicketkeeper: !player.isWicketkeeper })}
                        className={`px-2 py-1 rounded-lg text-xs font-black border ${
                          player.isWicketkeeper ? 'bg-purple-500 text-white border-purple-400' : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        WK
                      </button>
                    )}

                    {match.sport === 'Football' && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePlayer(idx, {
                            role: player.role.toLowerCase().includes('goal') ? 'Outfield' : 'Goalkeeper',
                          })
                        }
                        className={`px-2 py-1 rounded-lg text-xs font-black border ${
                          player.role.toLowerCase().includes('goal')
                            ? 'bg-purple-500 text-white border-purple-400'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        GK
                      </button>
                    )}

                    {match.sport === 'Volleyball' && (
                      <button
                        type="button"
                        onClick={() => updatePlayer(idx, { isLibero: !player.isLibero })}
                        className={`px-2 py-1 rounded-lg text-xs font-black border ${
                          player.isLibero ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        LIBERO
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => removePlayer(idx)}
                      className="px-2 py-1 rounded-lg text-xs font-bold bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-800"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          )}

          {/* Toss Section — every sport */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Toss Winner</label>
                <select
                  value={tossWinner}
                  onChange={(e) => setTossWinner(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                >
                  <option value="">Toss Pending / Decide at Ground</option>
                  <option value={match.team1Name}>{match.team1Name}</option>
                  <option value={match.team2Name}>{match.team2Name}</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Toss Decision</label>
                <select
                  value={tossDecision}
                  onChange={(e) => setTossDecision(e.target.value)}
                  disabled={!tossWinner}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold disabled:opacity-50"
                >
                  {tossOptionsForSport(match.sport).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Elected to {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className={`text-xs font-bold ${t1Starters === starterTarget && t2Starters === starterTarget ? 'text-slate-400' : 'text-amber-300'}`}>
            {t1Starters === starterTarget && t2Starters === starterTarget
              ? 'Validates exact starters, captain, vice-captain & sport roles before locking.'
              : `Lineups incomplete: ${t1Starters}/${starterTarget} and ${t2Starters}/${starterTarget} starters — both sides need exactly ${starterTarget} starters.`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || t1Starters !== starterTarget || t2Starters !== starterTarget}
              title={t1Starters !== starterTarget || t2Starters !== starterTarget ? 'Both teams need exactly the required number of starters' : undefined}
              onClick={handleConfirm}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Validating...' : 'Validate & Confirm Lineups'}
            </button>
          </div>
        </div>
      </div>
      <PlayerQuickProfileModal
        isOpen={previewPlayer !== null}
        onClose={() => setPreviewPlayer(null)}
        player={previewPlayer}
        sport={match.sport}
        teamName={currentTeamName}
      />
    </div>
  );
};
