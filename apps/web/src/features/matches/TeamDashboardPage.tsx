import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useToast } from '../../context/ToastContext.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { MatchCard } from '../../components/ui/MatchCard.js';
import { PlayerAvatar } from '../../components/ui/PlayerAvatar.js';
import { PlayerRoleChip } from '../../components/ui/PlayerRoleChip.js';
import { SportTacticalBoard } from '../../components/matches/SportTacticalBoard.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.js';
import { AiLogoStudioModal } from '../../components/common/AiLogoStudioModal.js';
import { sanitizeMobileDigits, validateIndianMobile } from '@sports-ghuru/shared';
import {
  Crown,
  MapPin,
  Phone,
  Plus,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';

export const TeamDashboardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState<any | null>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [captainName, setCaptainName] = useState('');
  const [viceCaptainName, setViceCaptainName] = useState('');
  const [coachName, setCoachName] = useState('');
  const [sportDetails, setSportDetails] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState<'roster' | 'tactics' | 'matches'>('roster');
  const [loading, setLoading] = useState(true);
  const [aiLogoOpen, setAiLogoOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Registered / Invited Player Controls
  const [lookupQ, setLookupQ] = useState('');
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('Player');

  const fetchTeam = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/matches/teams/${id}`);
      if (res.data.success) {
        const d = res.data.data;
        setTeam(d);
        setRoster(d.roster || []);
        setCaptainName(d.captainName || '');
        setViceCaptainName(d.viceCaptainName || '');
        setCoachName(d.coachName || '');
        setSportDetails(d.sportDetails || {});
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Team could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated || lookupQ.trim().length < 2) {
      setLookupResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/matches/players/lookup?q=${encodeURIComponent(lookupQ.trim())}`);
        if (res.data.success) setLookupResults(res.data.data || []);
      } catch {
        setLookupResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [lookupQ, isAuthenticated]);

  const canManage =
    isAuthenticated &&
    team &&
    (team.ownerUserId === user?.id || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN');

  const addRegistered = (rp: any) => {
    if (roster.some((m) => String(m.playerName || '').toLowerCase() === String(rp.fullName || '').toLowerCase())) {
      toast.warning(`${rp.fullName} is already in the team roster.`);
      return;
    }
    setRoster((prev) => [
      ...prev,
      {
        playerName: rp.fullName,
        userId: rp.userId || null,
        athleteProfileId: rp.athleteProfileId || null,
        usernameOrPhone: rp.username || rp.maskedPhone || null,
        photoUrl: rp.photoUrl || null,
        jerseyNumber: rp.jerseyNumber || null,
        shareSlug: rp.username || null,
        isVerified: Boolean(rp.isVerified),
        role: rp.playingPosition || 'Player',
        eligibilityStatus: 'ELIGIBLE',
      },
    ]);
    setLookupQ('');
    setLookupResults([]);
  };

  const addPhoneInvite = () => {
    const cleanName = inviteName.trim();
    if (cleanName.length < 2) {
      toast.error('Enter player full name (min 2 characters).');
      return;
    }
    const check = validateIndianMobile(invitePhone);
    if (!check.valid) {
      toast.error(check.error || 'Enter an exact 10-digit Indian mobile number.');
      return;
    }
    if (roster.some((m) => m.usernameOrPhone === check.digits || m.playerName.toLowerCase() === cleanName.toLowerCase())) {
      toast.warning('Player or mobile number already exists in roster.');
      return;
    }
    setRoster((prev) => [
      ...prev,
      {
        playerName: cleanName,
        usernameOrPhone: check.digits,
        role: inviteRole || 'Player',
        isPhoneInvite: true,
        eligibilityStatus: 'ELIGIBLE',
      },
    ]);
    setInviteName('');
    setInvitePhone('');
  };

  const saveRosterChanges = async () => {
    if (!team) return;
    if (captainName && viceCaptainName && captainName.trim().toLowerCase() === viceCaptainName.trim().toLowerCase()) {
      toast.error('Captain and Vice-Captain cannot be the same player.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.patch(`/matches/teams/${team.id}/roster`, {
        captainName: captainName || null,
        viceCaptainName: viceCaptainName || null,
        coachName: coachName.trim() || null,
        sportDetails,
        roster: roster.map((m) => ({
          playerName: m.playerName,
          role: m.role || 'Player',
          jerseyNumber: m.jerseyNumber ? Number(m.jerseyNumber) : null,
          athleteProfileId: m.athleteProfileId || null,
          userId: m.userId || null,
          usernameOrPhone: m.usernameOrPhone || null,
          isPhoneInvite: Boolean(m.isPhoneInvite),
          eligibilityStatus: m.eligibilityStatus || 'ELIGIBLE',
        })),
      });
      if (res.data.success) {
        const d = res.data.data;
        setTeam(d);
        setRoster(d.roster || []);
        toast.success('Team roster & leadership saved!');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to save roster.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-midnight text-slate-100 p-6">
        <LoadingState label="Loading Team Dashboard..." />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="min-h-screen bg-brand-midnight text-slate-100 p-6 max-w-3xl mx-auto">
        <ErrorState message={error || 'Team not found'} onRetry={fetchTeam} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-safe-nav">
      <PageHeader
        kicker={`${team.sport} TEAM CLUBHOUSE • ${team.shortCode}`}
        kickerIcon={<Shield className="w-4 h-4" />}
        title={team.name}
        subtitle={
          team.motto
            ? `"${team.motto}" • ${team.homeGround ? `${team.homeGround}, ` : ''}${team.city}`
            : `${team.homeGround ? `${team.homeGround}, ` : ''}${team.city}`
        }
        backTo="/matches?tab=teams"
        backLabel="All Teams"
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAiLogoOpen(true)}
                className="touch-target px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 font-black text-xs inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> AI Logo
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveRosterChanges}
                className="touch-target px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Roster Updates'}
              </button>
            </div>
          ) : null
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Team Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Squad Size', value: roster.length, cls: 'text-white' },
            { label: 'Played', value: team.stats?.played ?? 0, cls: 'text-cyan-300' },
            { label: 'Wins', value: team.stats?.wins ?? 0, cls: 'text-emerald-400' },
            { label: 'Losses', value: team.stats?.losses ?? 0, cls: 'text-rose-400' },
            { label: 'Captain', value: captainName || 'Unassigned', cls: 'text-amber-300 text-sm' },
          ].map((stat) => (
            <div key={stat.label} className="bg-brand-card border border-slate-800 rounded-2xl p-3.5">
              <div className="text-xs font-bold text-slate-400 uppercase">{stat.label}</div>
              <div className={`text-lg sm:text-xl font-black mt-1 truncate tabular-nums ${stat.cls}`}>{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-800 pb-3">
          {[
            { id: 'roster', label: `Roster & Roles (${roster.length})` },
            { id: 'tactics', label: `${team.sport} Tactical Lineup` },
            { id: 'matches', label: `Matches & Form (${team.recentMatches?.length || 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-brand-card text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: ROSTER & MANAGEMENT */}
        {activeTab === 'roster' && (
          <div className="space-y-5">
            {canManage && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="font-black text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Add Registered Athlete
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={lookupQ}
                      onChange={(e) => setLookupQ(e.target.value)}
                      placeholder="Search athlete by name, phone, username, or ID..."
                      className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white"
                    />
                  </div>
                  {lookupResults.length > 0 && (
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
                      {lookupResults.map((rp) => (
                        <div key={rp.userId || rp.athleteProfileId || rp.fullName} className="p-2 flex items-center justify-between gap-2">
                          <span className="font-bold text-white truncate">{rp.fullName}</span>
                          <button
                            type="button"
                            onClick={() => addRegistered(rp)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-brand-card border border-amber-500/30 rounded-2xl p-4 space-y-2.5">
                  <div className="font-black text-amber-300 flex items-center gap-1.5">
                    <Phone className="w-4 h-4" /> Invite Player by Mobile (10 Digits)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Player Full Name"
                      className="min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={invitePhone}
                      onPaste={(e) => {
                        e.preventDefault();
                        setInvitePhone(sanitizeMobileDigits(e.clipboardData.getData('text')));
                      }}
                      onChange={(e) => setInvitePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit Mobile"
                      className="min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                    />
                    <button
                      type="button"
                      onClick={addPhoneInvite}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black inline-flex items-center justify-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Invite
                    </button>
                  </div>
                </div>
              </div>
            )}

            {roster.length === 0 ? (
              <EmptyState title="Empty Team Roster" description="Add registered athletes or invite teammates using the forms above." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {roster.map((m, idx) => {
                  const isCap = captainName === m.playerName;
                  const isVC = viceCaptainName === m.playerName;
                  return (
                    <div
                      key={`${m.playerName}-${idx}`}
                      className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          name={m.playerName}
                          photoUrl={m.photoUrl}
                          jerseyNumber={m.jerseyNumber}
                          isVerified={Boolean(m.isVerified)}
                          size="md"
                          tone={isCap ? 'amber' : 'emerald'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {m.shareSlug ? (
                              <Link to={`/athletes/${m.shareSlug}`} className="font-black text-sm text-white hover:text-emerald-300 truncate">
                                {m.playerName}
                              </Link>
                            ) : (
                              <span className="font-black text-sm text-white truncate">{m.playerName}</span>
                            )}
                            {isCap && <PlayerRoleChip kind="CAPTAIN" />}
                            {isVC && <PlayerRoleChip kind="VICE_CAPTAIN" />}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">{m.role || 'Player'}</div>
                        </div>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setCaptainName(m.playerName);
                              if (viceCaptainName === m.playerName) setViceCaptainName('');
                            }}
                            className={`min-h-[34px] px-2.5 rounded-lg font-black border text-xs ${
                              isCap ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            C
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setViceCaptainName(m.playerName);
                              if (captainName === m.playerName) setCaptainName('');
                            }}
                            className={`min-h-[34px] px-2.5 rounded-lg font-black border text-xs ${
                              isVC ? 'bg-cyan-400 text-slate-950 border-cyan-300' : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            VC
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoster((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`Remove ${m.playerName}`}
                            className="min-h-[34px] px-2 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SPORT-SPECIFIC TACTICAL LINEUP */}
        {activeTab === 'tactics' && (
          <SportTacticalBoard
            sport={team.sport}
            sportDetails={sportDetails}
            onChange={canManage ? setSportDetails : () => {}}
            players={roster}
            readOnly={!canManage}
            onReorderPlayers={canManage ? setRoster : undefined}
          />
        )}

        {/* TAB 3: TEAM MATCH HISTORY */}
        {activeTab === 'matches' && (
          team.recentMatches?.length === 0 ? (
            <EmptyState
              title="No Matches Played Yet"
              description="Host a match with this team to start recording team form and verified player stats."
              action={
                <Link to="/matches/new" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black">
                  Create Match
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {team.recentMatches.map((m: any) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          )
        )}
      </div>
      <AiLogoStudioModal
        isOpen={aiLogoOpen}
        onClose={() => setAiLogoOpen(false)}
        targetType="TEAM"
        targetId={team.id}
        initialName={team.name}
        initialSport={team.sport}
        initialLocality={team.city}
        onApplied={() => {
          toast.success('AI Team Logo applied across site & scorecards!');
          fetchTeam();
        }}
      />
    </div>
  );
};
