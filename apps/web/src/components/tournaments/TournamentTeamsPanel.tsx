import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crown,
  Lock,
  MapPin,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import {
  draftTamilText,
  getTournamentSportConfig,
  sanitizeMobileDigits,
  TournamentSport,
} from '@sports-ghuru/shared';
import { CreateTeamStudioModal } from '../matches/CreateTeamStudioModal.js';
import {
  FormField,
  OptionCard,
  PrimaryActionButton,
  QuietActionButton,
  RescueCard,
  RescueSection,
  SelectField,
  SwitchToggle,
  TextField,
  VerifiedTick,
} from '../ui/RescuePrimitives.js';

export interface SquadPlayerItem {
  playerName: string;
  athleteProfileId?: string | null;
  userId?: string | null;
  role: string;
  jerseyNumber?: number | null;
}

export interface StagedTournamentTeam {
  id?: string;
  teamId?: string | null;
  nameEn: string;
  nameTa: string;
  logoUrl?: string | null;
  locality?: string;
  jerseyColor?: string;
  captainName?: string;
  captainPhone?: string;
  seedNumber?: number | null;
  paymentStatus: 'PENDING' | 'PAID' | 'PARTIAL' | 'WAIVED';
  registrationStatus: 'CONFIRMED' | 'WAITLIST' | 'WITHDRAWN' | 'DISQUALIFIED';
  isCommitteeTeam: boolean;
  squad: SquadPlayerItem[];
  squadLocked?: boolean;
  reEntryCount?: number;
  warnings?: string[];
}

interface Props {
  tournamentId?: string | null;
  sport: TournamentSport | string;
  fixtures?: any[];
  stagedTeams?: StagedTournamentTeam[];
  onStagedTeamsChange?: (teams: StagedTournamentTeam[]) => void;
  onStatusMessage?: (msg: string) => void;
}

function paymentLabel(status: StagedTournamentTeam['paymentStatus']): { text: string; tone: string } {
  if (status === 'PAID') return { text: 'Paid', tone: 'text-[#10b981]' };
  if (status === 'PARTIAL') return { text: 'Partial', tone: 'text-amber-500' };
  if (status === 'WAIVED') return { text: 'Waived', tone: 'text-slate-400' };
  return { text: 'Pending', tone: 'text-amber-500' };
}

export const TournamentTeamsPanel: React.FC<Props> = ({
  tournamentId,
  sport,
  fixtures = [],
  stagedTeams = [],
  onStagedTeamsChange,
  onStatusMessage,
}) => {
  const cfg = useMemo(() => getTournamentSportConfig(sport), [sport]);
  const [liveTeams, setLiveTeams] = useState<StagedTournamentTeam[]>([]);
  const [existingDirectory, setExistingDirectory] = useState<any[]>([]);

  // Focused Add Team Sheet states
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [addMode, setAddMode] = useState<'existing' | 'studio'>('studio');
  const [showMoreAddPaths, setShowMoreAddPaths] = useState(false);
  const [quickOrBulkMode, setQuickOrBulkMode] = useState<'none' | 'quick' | 'bulk'>('none');
  const [showCreateStudio, setShowCreateStudio] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [bulkTeamsText, setBulkTeamsText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Duplicate player conflict override
  const [pendingDuplicatePayload, setPendingDuplicatePayload] = useState<any | null>(null);
  const [duplicateOverrideReason, setDuplicateOverrideReason] = useState('');

  // Quick Add state
  const [manualForm, setManualForm] = useState({
    nameEn: '',
    nameTa: '',
    locality: 'Chennai',
    jerseyColor: '#047857',
    captainName: '',
    captainPhone: '',
    paymentStatus: 'PENDING' as 'PENDING' | 'PAID' | 'PARTIAL' | 'WAIVED',
    registrationStatus: 'CONFIRMED' as 'CONFIRMED' | 'WAITLIST',
    isCommitteeTeam: false,
  });

  // Focused Team / Squad Sheet
  const [activeTeamKey, setActiveTeamKey] = useState<string | null>(null);
  const [squadDraft, setSquadDraft] = useState<SquadPlayerItem[]>([]);
  const [squadChangeReason, setSquadChangeReason] = useState('');
  const [athleteLookupQuery, setAthleteLookupQuery] = useState('');
  const [athleteResults, setAthleteResults] = useState<any[]>([]);
  const [nameOnlyPlayer, setNameOnlyPlayer] = useState('');
  const [nameOnlyRole, setNameOnlyRole] = useState('Player');
  const [showDangerActions, setShowDangerActions] = useState(false);

  const teams = tournamentId ? liveTeams : stagedTeams;
  const activeTeam = useMemo(
    () => teams.find((t) => (t.id || t.nameEn) === activeTeamKey) || null,
    [teams, activeTeamKey]
  );

  const fetchLiveTeams = async () => {
    if (!tournamentId) return;
    try {
      const res = await api.get(`/tournament-os/${tournamentId}/teams`);
      if (res.data?.success) setLiveTeams(res.data.data || []);
    } catch {}
  };

  useEffect(() => {
    fetchLiveTeams();
  }, [tournamentId]);

  useEffect(() => {
    api
      .get(`/matches/teams?sport=${encodeURIComponent(cfg.sport)}`)
      .then((res) => {
        if (res.data?.success) setExistingDirectory(res.data.data || []);
      })
      .catch(() => {});
  }, [cfg.sport]);

  useEffect(() => {
    if (athleteLookupQuery.trim().length < 2) {
      setAthleteResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get(
          `/matches/players/lookup?q=${encodeURIComponent(
            athleteLookupQuery.trim()
          )}&sport=${encodeURIComponent(cfg.sport)}`
        )
        .then((res) => {
          if (res.data?.success) setAthleteResults(res.data.data || []);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [athleteLookupQuery, cfg.sport]);

  const filteredExisting = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const addedIds = new Set(teams.map((t) => t.teamId).filter(Boolean));
    return existingDirectory
      .filter((t) => !addedIds.has(t.id))
      .filter((t) => {
        if (!q) return true;
        return (
          String(t.name || '').toLowerCase().includes(q) ||
          String(t.city || '').toLowerCase().includes(q) ||
          String(t.captainName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [existingDirectory, searchText, teams]);

  const addTeamPayload = async (payload: any): Promise<boolean> => {
    setErrMsg('');
    if (!tournamentId) {
      const dup = stagedTeams.some(
        (x) => x.nameEn.trim().toLowerCase() === String(payload.nameEn || '').trim().toLowerCase()
      );
      if (dup) {
        setErrMsg(`"${payload.nameEn}" is already added.`);
        return false;
      }
      const next: StagedTournamentTeam = {
        id: `staged-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        teamId: payload.teamId || null,
        nameEn: payload.nameEn,
        nameTa: payload.nameTa || draftTamilText(payload.nameEn),
        logoUrl: payload.logoUrl || null,
        locality: payload.locality || 'Chennai',
        jerseyColor: payload.jerseyColor || '#047857',
        captainName: payload.captainName || '',
        captainPhone: payload.captainPhone || '',
        seedNumber: payload.seedNumber || stagedTeams.length + 1,
        paymentStatus: payload.paymentStatus || 'PENDING',
        registrationStatus: payload.registrationStatus || 'CONFIRMED',
        isCommitteeTeam: Boolean(payload.isCommitteeTeam),
        squad: payload.squad || [],
      };
      onStagedTeamsChange?.([...stagedTeams, next]);
      onStatusMessage?.(`Added "${next.nameEn}" to tournament.`);
      return true;
    }

    setBusy(true);
    try {
      const res = await api.post(`/tournament-os/${tournamentId}/teams`, payload);
      if (res.data?.success) {
        setPendingDuplicatePayload(null);
        setDuplicateOverrideReason('');
        await fetchLiveTeams();
        const warn = res.data.data?.warnings?.[0];
        onStatusMessage?.(
          warn ? `Added "${payload.nameEn}" (${warn}).` : `Added "${payload.nameEn}" to tournament.`
        );
        return true;
      }
    } catch (err: any) {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message || 'Could not add team.';
      if (code === 'DUPLICATE_PLAYER_IN_TOURNAMENT') {
        setPendingDuplicatePayload(payload);
      }
      setErrMsg(msg);
    } finally {
      setBusy(false);
    }
    return false;
  };

  const handleAddExistingTeam = async (t: any) => {
    const mappedSquad: SquadPlayerItem[] = (
      Array.isArray(t.members) && t.members.length > 0 ? t.members : t.roster || []
    ).map((m: any) => ({
      playerName: m.playerName,
      athleteProfileId: m.athleteProfileId || null,
      userId: m.userId || null,
      role: m.role || 'Player',
      jerseyNumber: m.jerseyNumber ?? null,
    }));
    const ok = await addTeamPayload({
      teamId: t.id,
      nameEn: t.name,
      nameTa: t.nameTa || draftTamilText(t.name),
      logoUrl: t.logoUrl || null,
      locality: t.city || 'Chennai',
      jerseyColor: t.themeColor || '#047857',
      captainName: t.captainName || '',
      paymentStatus: 'PENDING',
      registrationStatus: 'CONFIRMED',
      squad: mappedSquad,
    });
    if (ok) setShowAddSheet(false);
  };

  const handleSaveManualTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualForm.nameEn.trim().length < 2) {
      setErrMsg('Team name must be at least 2 characters.');
      return;
    }
    const ok = await addTeamPayload({
      nameEn: manualForm.nameEn.trim(),
      nameTa: manualForm.nameTa.trim() || draftTamilText(manualForm.nameEn.trim()),
      locality: manualForm.locality.trim() || 'Chennai',
      jerseyColor: manualForm.jerseyColor,
      captainName: manualForm.captainName.trim() || undefined,
      captainPhone: sanitizeMobileDigits(manualForm.captainPhone) || undefined,
      paymentStatus: manualForm.paymentStatus,
      registrationStatus: manualForm.registrationStatus,
      isCommitteeTeam: manualForm.isCommitteeTeam,
      squad: [],
    });
    if (ok) {
      setManualForm({
        nameEn: '',
        nameTa: '',
        locality: 'Chennai',
        jerseyColor: '#047857',
        captainName: '',
        captainPhone: '',
        paymentStatus: 'PENDING',
        registrationStatus: 'CONFIRMED',
        isCommitteeTeam: false,
      });
      setQuickOrBulkMode('none');
      setShowAddSheet(false);
    }
  };

  const openManageTeam = (tm: StagedTournamentTeam) => {
    setActiveTeamKey(tm.id || tm.nameEn);
    setSquadDraft([...(tm.squad || [])]);
    setSquadChangeReason('');
    setShowDangerActions(false);
    setErrMsg('');
  };

  const saveSquadChanges = async (tm: StagedTournamentTeam) => {
    setErrMsg('');
    if (!tournamentId) {
      const next = stagedTeams.map((x) =>
        (x.id && x.id === tm.id) || x.nameEn === tm.nameEn ? { ...x, squad: squadDraft } : x
      );
      onStagedTeamsChange?.(next);
      setActiveTeamKey(null);
      return;
    }
    try {
      const res = await api.patch(`/tournament-os/${tournamentId}/teams/${tm.id}/squad`, {
        squad: squadDraft,
        reason: squadChangeReason.trim() || undefined,
      });
      if (res.data?.success) {
        setActiveTeamKey(null);
        await fetchLiveTeams();
        onStatusMessage?.(`Squad updated for ${tm.nameEn}.`);
      }
    } catch (err: any) {
      setErrMsg(err?.response?.data?.error?.message || 'Could not update squad.');
    }
  };

  const updateTeamField = async (
    tm: StagedTournamentTeam,
    patch: {
      paymentStatus?: StagedTournamentTeam['paymentStatus'];
      registrationStatus?: StagedTournamentTeam['registrationStatus'];
      disqualificationPolicy?: string;
    }
  ) => {
    if (!tournamentId) {
      onStagedTeamsChange?.(
        stagedTeams.map((x) =>
          (x.id && x.id === tm.id) || x.nameEn === tm.nameEn ? { ...x, ...patch } : x
        )
      );
      return;
    }
    if (tm.id) {
      await api.patch(`/tournament-os/${tournamentId}/teams/${tm.id}`, patch);
      await fetchLiveTeams();
    }
  };

  const teamHasStartedMatch = (tm: StagedTournamentTeam) =>
    Boolean(tm.squadLocked) ||
    fixtures.some(
      (f) =>
        ['LIVE', 'COMPLETED'].includes(f.status) &&
        f.team2Name !== 'BYE' &&
        (f.team1TournamentTeamId === tm.id ||
          f.team2TournamentTeamId === tm.id ||
          f.team1Name === tm.nameEn ||
          f.team2Name === tm.nameEn)
    );

  const confirmedCount = teams.filter((t) => t.registrationStatus === 'CONFIRMED').length;
  const waitlistCount = teams.filter((t) => t.registrationStatus === 'WAITLIST').length;

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header + Primary Actions */}
      <RescueSection
        title={`Teams (${confirmedCount} confirmed${waitlistCount ? ` · ${waitlistCount} waitlist` : ''})`}
        helper={`Creator-only roster · ${cfg.squadLimits.minSquad}–${cfg.squadLimits.maxSquad} players per ${cfg.sport} squad`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <PrimaryActionButton
            type="button"
            onClick={() => {
              setErrMsg('');
              setAddMode(existingDirectory.length > 0 ? 'existing' : 'studio');
              setShowMoreAddPaths(false);
              setQuickOrBulkMode('none');
              setShowAddSheet(true);
            }}
          >
            <Plus className="w-5 h-5" /> Add Team
          </PrimaryActionButton>
          <QuietActionButton
            type="button"
            className="w-full justify-center border border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
            onClick={() => {
              setErrMsg('');
              setShowCreateStudio(true);
            }}
          >
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Create New Team Studio</span>
          </QuietActionButton>
        </div>
      </RescueSection>

      {/* Conflict explained in one sentence + optional creator override */}
      {errMsg && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-[14px] font-bold text-rose-500">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errMsg}</span>
          </div>
          {pendingDuplicatePayload && (
            <div className="space-y-2 pt-1">
              <TextField
                value={duplicateOverrideReason}
                onChange={(e) => setDuplicateOverrideReason(e.target.value)}
                placeholder="Reason to allow override (e.g. Emergency substitute)"
              />
              <QuietActionButton
                type="button"
                disabled={duplicateOverrideReason.trim().length < 4 || busy}
                onClick={() =>
                  void addTeamPayload({
                    ...pendingDuplicatePayload,
                    overrideDuplicatePlayerReason: duplicateOverrideReason.trim(),
                  })
                }
              >
                Override &amp; Add Team
              </QuietActionButton>
            </div>
          )}
        </div>
      )}

      {/* High-Visibility Mobile-First Team List */}
      {teams.length === 0 ? (
        <RescueCard className="text-center py-7 space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <Shield className="w-6 h-6" />
          </div>
          <p className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>
            No {cfg.sport} teams added yet
          </p>
          <p className="sg-helper max-w-sm mx-auto">
            Add an existing Sports Ghuru team or build a new franchise squad with crest, kit &amp; players.
          </p>
        </RescueCard>
      ) : (
        <div className="space-y-2.5">
          {teams.map((tm, idx) => {
            const initials = tm.nameEn
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('');
            const locked = teamHasStartedMatch(tm);
            const pay = paymentLabel(tm.paymentStatus);
            const squadCount = tm.squad?.length || 0;
            const accentColor = tm.jerseyColor || '#047857';

            return (
              <button
                key={tm.id || tm.nameEn}
                type="button"
                onClick={() => openManageTeam(tm)}
                className="w-full rounded-2xl border border-l-4 p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left transition hover:border-emerald-500/50"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  borderLeftColor: accentColor,
                  color: 'var(--ink)',
                }}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {tm.logoUrl ? (
                    <img
                      src={tm.logoUrl}
                      alt={tm.nameEn}
                      className="w-12 h-12 rounded-2xl object-cover shrink-0 border-2"
                      style={{ borderColor: accentColor }}
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-2xl text-white font-black text-[14px] flex flex-col items-center justify-center shrink-0 shadow-sm"
                      style={{ backgroundColor: accentColor }}
                    >
                      <span>{initials || 'SG'}</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className="px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider shrink-0"
                          style={{
                            background: `${accentColor}22`,
                            color: accentColor,
                          }}
                        >
                          #{tm.seedNumber || idx + 1}
                        </span>
                        <span className="text-[16px] font-extrabold leading-snug break-words" style={{ color: 'var(--ink)' }}>
                          {tm.nameEn}
                        </span>
                        {locked && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      </div>

                      <span className={`text-[12px] font-extrabold shrink-0 ${pay.tone}`}>
                        {pay.text}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
                      <span className="inline-flex items-center gap-1">
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{tm.captainName || 'Captain TBD'}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          squadCount >= cfg.squadLimits.minSquad ? 'text-[#10b981]' : ''
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {squadCount}/{cfg.squadLimits.minSquad} players
                        </span>
                      </span>
                      {tm.locality && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span>{tm.locality}</span>
                        </span>
                      )}
                      {tm.registrationStatus !== 'CONFIRMED' && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[11px] font-black">
                          {tm.registrationStatus}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
              </button>
            );
          })}
        </div>
      )}

      {/* ================= FOCUSED ADD TEAM SHEET ================= */}
      {showAddSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Team to Tournament"
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-5"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="sg-title-screen">Add Team</h3>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                aria-label="Close add team sheet"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <OptionCard
                layout="tile"
                icon={<Users className="w-5 h-5 text-emerald-400" />}
                selected={addMode === 'existing' && quickOrBulkMode === 'none'}
                title="Existing Teams"
                description="Pick registered team"
                onSelect={() => {
                  setQuickOrBulkMode('none');
                  setAddMode('existing');
                }}
              />
              <OptionCard
                layout="tile"
                icon={<Shield className="w-5 h-5 text-cyan-400" />}
                selected={addMode === 'studio' && quickOrBulkMode === 'none'}
                title="Create Team"
                description="Logo, kit & squad studio"
                onSelect={() => {
                  setQuickOrBulkMode('none');
                  setAddMode('studio');
                }}
              />
            </div>

            {/* Secondary shortcuts: Quick Name Only or Bulk Paste */}
            <div>
              <button
                type="button"
                onClick={() => setShowMoreAddPaths((v) => !v)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#047857] dark:text-emerald-400"
              >
                {showMoreAddPaths ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {quickOrBulkMode !== 'none'
                  ? 'Back to Existing Teams / Team Studio'
                  : 'Quick name-only or bulk paste options'}
              </button>

              {showMoreAddPaths && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <QuietActionButton
                    type="button"
                    onClick={() => setQuickOrBulkMode((m) => (m === 'quick' ? 'none' : 'quick'))}
                  >
                    {quickOrBulkMode === 'quick' ? 'Hide Quick Form' : 'Quick Add (Name Only)'}
                  </QuietActionButton>
                  <QuietActionButton
                    type="button"
                    onClick={() => setQuickOrBulkMode((m) => (m === 'bulk' ? 'none' : 'bulk'))}
                  >
                    {quickOrBulkMode === 'bulk' ? 'Hide Bulk Paste' : 'Bulk Paste Names'}
                  </QuietActionButton>
                </div>
              )}
            </div>

            {/* Mode 1: Bulk Paste */}
            {quickOrBulkMode === 'bulk' ? (
              <div className="space-y-4">
                <FormField
                  label="Paste Team Names (1 per line)"
                  helper="Auto-generates Tamil names and adds confirmed entries."
                >
                  <textarea
                    rows={5}
                    value={bulkTeamsText}
                    onChange={(e) => setBulkTeamsText(e.target.value)}
                    placeholder={'Marina Sharks\nAdyar Kings\nMylapore Royals'}
                    className="w-full rounded-xl border px-3.5 py-3 text-[16px] bg-transparent"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                  />
                </FormField>
                <PrimaryActionButton
                  type="button"
                  disabled={busy || !bulkTeamsText.trim()}
                  onClick={async () => {
                    const names = Array.from(
                      new Set(
                        bulkTeamsText
                          .split(/\r?\n|,/)
                          .map((s) => s.trim())
                          .filter((s) => s.length >= 2)
                      )
                    );
                    if (!names.length) return;
                    if (!tournamentId) {
                      const existingSet = new Set(
                        stagedTeams.map((t) => t.nameEn.trim().toLowerCase())
                      );
                      const toAdd: StagedTournamentTeam[] = names
                        .filter((n) => !existingSet.has(n.toLowerCase()))
                        .map((n, i) => ({
                          id: `staged-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
                          teamId: null,
                          nameEn: n,
                          nameTa: draftTamilText(n),
                          locality: 'Chennai',
                          jerseyColor: '#047857',
                          paymentStatus: 'PENDING',
                          registrationStatus: 'CONFIRMED',
                          isCommitteeTeam: false,
                          squad: [],
                          seedNumber: stagedTeams.length + i + 1,
                        }));
                      onStagedTeamsChange?.([...stagedTeams, ...toAdd]);
                      onStatusMessage?.(`Added ${toAdd.length} team(s).`);
                      setBulkTeamsText('');
                      setQuickOrBulkMode('none');
                      setShowAddSheet(false);
                      return;
                    }
                    setBusy(true);
                    let addedCount = 0;
                    for (const n of names) {
                      try {
                        const res = await api.post(`/tournament-os/${tournamentId}/teams`, {
                          nameEn: n,
                          nameTa: draftTamilText(n),
                          locality: 'Chennai',
                          jerseyColor: '#047857',
                          paymentStatus: 'PENDING',
                          registrationStatus: 'CONFIRMED',
                          squad: [],
                        });
                        if (res.data?.success) addedCount++;
                      } catch {}
                    }
                    await fetchLiveTeams();
                    setBusy(false);
                    onStatusMessage?.(`Bulk added ${addedCount} of ${names.length} team(s).`);
                    setBulkTeamsText('');
                    setQuickOrBulkMode('none');
                    setShowAddSheet(false);
                  }}
                >
                  {busy ? 'Adding...' : 'Add All Listed Teams'}
                </PrimaryActionButton>
              </div>
            ) : quickOrBulkMode === 'quick' ? (
              /* Secondary Mode: Quick Add Form */
              <form onSubmit={handleSaveManualTeam} className="space-y-4">
                <FormField label="Team Name (English)" required>
                  <TextField
                    required
                    placeholder="e.g. Marina Sharks"
                    value={manualForm.nameEn}
                    onChange={(e) =>
                      setManualForm((p) => ({
                        ...p,
                        nameEn: e.target.value,
                        nameTa: draftTamilText(e.target.value),
                      }))
                    }
                  />
                </FormField>

                <FormField label="Captain Name">
                  <TextField
                    placeholder="Optional captain name"
                    value={manualForm.captainName}
                    onChange={(e) => setManualForm((p) => ({ ...p, captainName: e.target.value }))}
                  />
                </FormField>

                <FormField label="Captain Mobile (Private)">
                  <TextField
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={manualForm.captainPhone}
                    onChange={(e) =>
                      setManualForm((p) => ({
                        ...p,
                        captainPhone: sanitizeMobileDigits(e.target.value),
                      }))
                    }
                  />
                </FormField>

                <FormField label="Area / Locality">
                  <TextField
                    placeholder="e.g. Mylapore"
                    value={manualForm.locality}
                    onChange={(e) => setManualForm((p) => ({ ...p, locality: e.target.value }))}
                  />
                </FormField>

                <SwitchToggle
                  label="Committee Team"
                  description="Mark as host committee team for direct bracket placement."
                  checked={manualForm.isCommitteeTeam}
                  onChange={(checked) => setManualForm((p) => ({ ...p, isCommitteeTeam: checked }))}
                />

                <PrimaryActionButton type="submit" disabled={busy}>
                  {busy ? 'Saving...' : 'Save Team to Tournament'}
                </PrimaryActionButton>
              </form>
            ) : addMode === 'existing' ? (
              /* Primary Mode 1: Search Existing Sports Ghuru Teams */
              <div className="space-y-4">
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute left-3.5 top-4 pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  />
                  <TextField
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={`Search ${cfg.sport} teams by name or locality...`}
                    className="pl-10"
                  />
                </div>

                {filteredExisting.length > 0 ? (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                    {filteredExisting.map((t) => {
                      const initials = String(t.name || 'SG')
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w: string) => w[0]?.toUpperCase() || '')
                        .join('');
                      const playerCount = t.members?.length || t.roster?.length || 0;
                      return (
                        <div
                          key={t.id}
                          className="rounded-2xl border p-3 flex items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {t.logoUrl ? (
                              <img
                                src={t.logoUrl}
                                alt={t.name}
                                className="w-11 h-11 rounded-xl object-cover shrink-0 border"
                                style={{ borderColor: 'var(--border)' }}
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-black text-[13px] flex items-center justify-center shrink-0">
                                {t.shortCode || initials || 'SG'}
                              </div>
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="text-[15px] font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                                  {t.name}
                                </p>
                                {t.shortCode && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-[11px] font-black shrink-0">
                                    {t.shortCode}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] font-semibold" style={{ color: 'var(--muted)' }}>
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-cyan-400" />
                                  {t.city || 'Chennai'}
                                </span>
                                {t.captainName && (
                                  <span className="inline-flex items-center gap-1">
                                    <Crown className="w-3 h-3 text-amber-400" />
                                    {t.captainName}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-[#10b981]">
                                  <Users className="w-3 h-3" />
                                  {playerCount} players
                                </span>
                              </div>
                            </div>
                          </div>
                          <QuietActionButton
                            type="button"
                            disabled={busy}
                            className="shrink-0 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400"
                            onClick={() => void handleAddExistingTeam(t)}
                          >
                            <Plus className="w-4 h-4" /> Add
                          </QuietActionButton>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-5 text-center space-y-3">
                    <p className="sg-helper">No matching teams found for {cfg.sport}.</p>
                    <PrimaryActionButton
                      type="button"
                      onClick={() => {
                        setShowAddSheet(false);
                        setShowCreateStudio(true);
                      }}
                    >
                      <Sparkles className="w-4 h-4" /> Create {cfg.sport} Team in Studio
                    </PrimaryActionButton>
                  </div>
                )}
              </div>
            ) : (
              /* Primary Mode 2: Existing Team Franchise Studio Launcher */
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-4"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-[16px] font-extrabold" style={{ color: 'var(--ink)' }}>
                      {cfg.sport} Team Franchise Studio
                    </h4>
                    <p className="sg-helper leading-relaxed">
                      Use Sports Ghuru&apos;s full team builder: crest &amp; kit designer, tactical board, registered players lookup, and 10-digit WhatsApp teammate invites. Newly created teams are added straight into this tournament.
                    </p>
                  </div>
                </div>

                <PrimaryActionButton
                  type="button"
                  onClick={() => {
                    setShowAddSheet(false);
                    setShowCreateStudio(true);
                  }}
                >
                  <Shield className="w-5 h-5" /> Open {cfg.sport} Team Studio
                </PrimaryActionButton>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= FOCUSED TEAM & SQUAD SHEET ================= */}
      {activeTeam && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${activeTeam.nameEn}`}
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-6"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="sg-helper truncate">{activeTeam.nameTa}</p>
                <h3 className="sg-title-screen truncate">{activeTeam.nameEn}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTeamKey(null)}
                aria-label="Close team editor"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Fee & Squad Section */}
            <div className="space-y-4">
              <FormField label="Entry Fee Status">
                <SelectField
                  value={activeTeam.paymentStatus}
                  onChange={(e) =>
                    void updateTeamField(activeTeam, {
                      paymentStatus: e.target.value as StagedTournamentTeam['paymentStatus'],
                    })
                  }
                >
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="WAIVED">Waived</option>
                </SelectField>
              </FormField>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="sg-title-section flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#047857]" />
                    Squad ({squadDraft.length}/{cfg.squadLimits.maxSquad})
                  </span>
                </div>

                <TextField
                  value={athleteLookupQuery}
                  onChange={(e) => setAthleteLookupQuery(e.target.value)}
                  placeholder="Link registered athletes by name or phone..."
                />
                {athleteResults.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {athleteResults.slice(0, 6).map((a) => (
                      <button
                        key={a.athleteProfileId || a.userId}
                        type="button"
                        onClick={() => {
                          if (
                            squadDraft.some(
                              (p) => p.athleteProfileId && p.athleteProfileId === a.athleteProfileId
                            )
                          ) {
                            return;
                          }
                          setSquadDraft((prev) => [
                            ...prev,
                            {
                              playerName: a.fullName,
                              athleteProfileId: a.athleteProfileId || null,
                              userId: a.userId || null,
                              role: a.primaryRole || 'Player',
                              jerseyNumber: a.jerseyNumber ?? prev.length + 1,
                            },
                          ]);
                          setAthleteLookupQuery('');
                          setAthleteResults([]);
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-[#047857]/12 text-[#047857] dark:text-emerald-300 text-[13px] font-bold inline-flex items-center gap-1"
                      >
                        <span>+ {a.fullName}</span>
                        {a.isVerified && <VerifiedTick />}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <TextField
                    value={nameOnlyPlayer}
                    onChange={(e) => setNameOnlyPlayer(e.target.value)}
                    placeholder="Add local player name"
                    className="flex-1"
                  />
                  <TextField
                    value={nameOnlyRole}
                    onChange={(e) => setNameOnlyRole(e.target.value)}
                    placeholder="Role"
                    className="w-28"
                  />
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      if (nameOnlyPlayer.trim().length < 2) return;
                      setSquadDraft((prev) => [
                        ...prev,
                        {
                          playerName: nameOnlyPlayer.trim(),
                          role: nameOnlyRole.trim() || 'Player',
                          jerseyNumber: prev.length + 1,
                        },
                      ]);
                      setNameOnlyPlayer('');
                    }}
                  >
                    Add
                  </QuietActionButton>
                </div>

                {squadDraft.length > 0 && (
                  <div className="divide-y max-h-48 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
                    {squadDraft.map((pl, pIdx) => (
                      <div key={pIdx} className="py-2 flex items-center justify-between gap-2 text-[14px]">
                        <span className="truncate flex items-center gap-1.5">
                          <strong>#{pl.jerseyNumber ?? pIdx + 1}</strong> {pl.playerName}{' '}
                          <span style={{ color: 'var(--muted)' }}>({pl.role})</span>
                          {pl.athleteProfileId && <VerifiedTick label="Linked Sports Ghuru Athlete" />}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSquadDraft((prev) => prev.filter((_, j) => j !== pIdx))}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-rose-500"
                          aria-label={`Remove ${pl.playerName}`}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {teamHasStartedMatch(activeTeam) && (
                  <FormField
                    label="Post-Start Change Reason"
                    helper="Mandatory when replacing a player after tournament play has begun."
                    required
                  >
                    <TextField
                      value={squadChangeReason}
                      onChange={(e) => setSquadChangeReason(e.target.value)}
                      placeholder="e.g. Injury replacement approved by committee"
                    />
                  </FormField>
                )}

                <PrimaryActionButton
                  type="button"
                  onClick={() => void saveSquadChanges(activeTeam)}
                >
                  Save Squad ({squadDraft.length} players)
                </PrimaryActionButton>
              </div>
            </div>

            {/* Disqualification & Removal tucked behind More */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setShowDangerActions((v) => !v)}
                className="min-h-[44px] w-full flex items-center justify-between text-[14px] font-semibold"
                style={{ color: 'var(--muted)' }}
              >
                <span>Status &amp; Disqualification</span>
                {showDangerActions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showDangerActions && (
                <div className="space-y-4 pt-3">
                  <FormField label="Registration Status">
                    <SelectField
                      value={activeTeam.registrationStatus}
                      onChange={(e) => {
                        const registrationStatus = e.target.value as StagedTournamentTeam['registrationStatus'];
                        void updateTeamField(activeTeam, {
                          registrationStatus,
                          ...(registrationStatus === 'DISQUALIFIED'
                            ? { disqualificationPolicy: 'RESULTS_VOID' }
                            : {}),
                        });
                      }}
                    >
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="WAITLIST">Waitlist</option>
                      <option value="WITHDRAWN">Withdrawn</option>
                      <option value="DISQUALIFIED">Disqualified (Void Results)</option>
                    </SelectField>
                  </FormField>

                  <QuietActionButton
                    type="button"
                    className="w-full text-rose-500"
                    onClick={async () => {
                      if (!tournamentId) {
                        onStagedTeamsChange?.(
                          stagedTeams.filter(
                            (x) => x.id !== activeTeam.id && x.nameEn !== activeTeam.nameEn
                          )
                        );
                        setActiveTeamKey(null);
                      } else if (activeTeam.id) {
                        try {
                          await api.delete(`/tournament-os/${tournamentId}/teams/${activeTeam.id}`);
                          await fetchLiveTeams();
                          setActiveTeamKey(null);
                        } catch (err: any) {
                          setErrMsg(err?.response?.data?.error?.message || 'Cannot remove team.');
                        }
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" /> Remove Team from Tournament
                  </QuietActionButton>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CreateTeamStudioModal
        isOpen={showCreateStudio}
        onClose={() => setShowCreateStudio(false)}
        initialSport={cfg.sport}
        onCreated={(createdTeam) => {
          if (createdTeam) {
            void handleAddExistingTeam(createdTeam);
          }
          api
            .get(`/matches/teams?sport=${encodeURIComponent(cfg.sport)}`)
            .then((res) => {
              if (res.data?.success) setExistingDirectory(res.data.data || []);
            })
            .catch(() => {});
        }}
      />
    </div>
  );
};
