import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  MessageCircle,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { validateIndianMobile } from '@sports-ghuru/shared';
import {
  FormField,
  OptionCard,
  PrimaryActionButton,
  QuietActionButton,
  RescueCard,
  RescueSection,
  SelectField,
  TextField,
  VerifiedTick,
} from '../ui/RescuePrimitives.js';

export interface StagedScorerEntry {
  id?: string;
  userId?: string | null;
  scorerName: string;
  invitedPhone?: string | null;
  fixtureId?: string | null;
  status?: string;
  isVerifiedScorer?: boolean;
  inviteToken?: string;
}

interface Props {
  tournamentId?: string | null;
  tournamentTitle?: string;
  tournamentSlug?: string;
  fixtures?: any[];
  stagedScorers?: StagedScorerEntry[];
  onStagedScorersChange?: (list: StagedScorerEntry[]) => void;
  onStatusMessage?: (msg: string) => void;
}

export const TournamentScorersPanel: React.FC<Props> = ({
  tournamentId,
  tournamentTitle = 'Tournament',
  tournamentSlug,
  fixtures = [],
  stagedScorers = [],
  onStagedScorersChange,
  onStatusMessage,
}) => {
  const [liveScorers, setLiveScorers] = useState<StagedScorerEntry[]>([]);
  const [candidateQuery, setCandidateQuery] = useState('');
  const [candidates, setCandidates] = useState<any[]>([]);

  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [inviteTab, setInviteTab] = useState<'whatsapp' | 'search'>('whatsapp');
  const [showFixtureScopeInSheet, setShowFixtureScopeInSheet] = useState(false);
  const [fixtureScopeId, setFixtureScopeId] = useState<string>('');
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // Focused "Assign to matches" sheet for an already added scorer
  const [assigningScorer, setAssigningScorer] = useState<StagedScorerEntry | null>(null);
  const [assignFixtureId, setAssignFixtureId] = useState<string>('');

  const [auditInfo, setAuditInfo] = useState<{ auditLogs: any[]; scoreCorrections: any[] } | null>(
    null
  );
  const [showAudit, setShowAudit] = useState(false);

  const scorers = tournamentId ? liveScorers : stagedScorers;
  const assignableFixtures = fixtures.filter((f) => f.team2Name !== 'BYE');

  const fetchScorers = async () => {
    if (!tournamentId) return;
    try {
      const res = await api.get(`/tournament-os/${tournamentId}/scorers`);
      if (res.data?.success) setLiveScorers(res.data.data || []);
    } catch {}
  };

  useEffect(() => {
    fetchScorers();
  }, [tournamentId]);

  useEffect(() => {
    const q = candidateQuery.trim();
    if (inviteTab !== 'search' || q.length < 3) {
      setCandidates([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get(`/tournament-os/users/search?q=${encodeURIComponent(q)}`)
        .then((res) => {
          if (res.data?.success) setCandidates(res.data.data || []);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [candidateQuery, inviteTab]);

  const handleAssignScorer = async (entry: StagedScorerEntry): Promise<boolean> => {
    setErrMsg('');
    if (!tournamentId) {
      onStagedScorersChange?.([
        ...stagedScorers,
        {
          id: `staged-sc-${Date.now()}`,
          ...entry,
          status: entry.userId ? 'ACTIVE' : 'INVITED',
        },
      ]);
      onStatusMessage?.(`Assigned scorer "${entry.scorerName}".`);
      return true;
    }

    try {
      const res = await api.post(`/tournament-os/${tournamentId}/scorers`, {
        userId: entry.userId || null,
        scorerName: entry.scorerName,
        invitedPhone: entry.invitedPhone || null,
        fixtureId: entry.fixtureId || null,
      });
      if (res.data?.success) {
        await fetchScorers();
        onStatusMessage?.(
          entry.fixtureId
            ? `Assigned ${entry.scorerName} to selected match.`
            : `Assigned ${entry.scorerName} as tournament scorer.`
        );
        return true;
      }
    } catch (err: any) {
      setErrMsg(err?.response?.data?.error?.message || 'Could not assign scorer.');
    }
    return false;
  };

  const buildWhatsappInviteUrl = (sc: StagedScorerEntry) => {
    const link = `${window.location.origin}/tournaments/${tournamentSlug || ''}`;
    const msg = `🎯 Hi ${sc.scorerName}, you have been assigned as Official Scorer for *${tournamentTitle}* on Sports Ghuru.\nLog in to run your assigned live scoreboard:\n${link}`;
    const clean = String(sc.invitedPhone || '').replace(/\D/g, '').slice(-10);
    return `https://wa.me/${clean.length === 10 ? `91${clean}` : ''}?text=${encodeURIComponent(msg)}`;
  };

  const handleInviteByPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    const check = validateIndianMobile(invitePhone);
    if (!check.valid) {
      setErrMsg(check.error || 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (inviteName.trim().length < 2) {
      setErrMsg('Scorer name is required.');
      return;
    }
    const ok = await handleAssignScorer({
      scorerName: inviteName.trim(),
      invitedPhone: check.digits,
      fixtureId: fixtureScopeId || null,
    });
    if (ok) {
      setInviteName('');
      setInvitePhone('');
      setFixtureScopeId('');
      setShowInviteSheet(false);
    }
  };

  const handleSaveMatchAssignment = async () => {
    if (!assigningScorer) return;
    if (!tournamentId) {
      onStagedScorersChange?.(
        stagedScorers.map((s) =>
          s.id === assigningScorer.id ? { ...s, fixtureId: assignFixtureId || null } : s
        )
      );
      setAssigningScorer(null);
      return;
    }

    try {
      const ok = await handleAssignScorer({
        userId: assigningScorer.userId || null,
        scorerName: assigningScorer.scorerName,
        invitedPhone: assigningScorer.invitedPhone || null,
        fixtureId: assignFixtureId || null,
      });
      if (ok && assigningScorer.id) {
        await api.delete(`/tournament-os/${tournamentId}/scorers/${assigningScorer.id}`);
        await fetchScorers();
      }
      setAssigningScorer(null);
    } catch {}
  };

  const loadAuditLogs = async () => {
    if (!tournamentId) return;
    try {
      const res = await api.get(`/tournament-os/${tournamentId}/audit-logs`);
      if (res.data?.success) setAuditInfo(res.data.data);
    } catch {}
  };

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header + ONE Primary CTA */}
      <RescueSection
        title={`Scorers (${scorers.length})`}
        helper="Scorers can operate only their assigned matches; handovers keep every ball/event intact."
      >
        <PrimaryActionButton
          type="button"
          onClick={() => {
            setErrMsg('');
            setInviteTab('whatsapp');
            setShowFixtureScopeInSheet(false);
            setShowInviteSheet(true);
          }}
        >
          <UserPlus className="w-5 h-5" /> Invite Scorer
        </PrimaryActionButton>
      </RescueSection>

      {errMsg && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-[14px] font-bold text-rose-500 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Assigned Scorers List */}
      {scorers.length === 0 ? (
        <p className="sg-helper py-4 text-center">
          No extra scorers assigned yet — you can score all matches directly or invite via WhatsApp.
        </p>
      ) : (
        <RescueCard>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {scorers.map((sc) => {
              const fxLabel = sc.fixtureId
                ? fixtures.find((f) => f.id === sc.fixtureId)
                : null;
              return (
                <div
                  key={sc.id || `${sc.scorerName}-${sc.fixtureId || 'all'}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[16px] font-bold flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{sc.scorerName}</span>
                      {sc.isVerifiedScorer && <VerifiedTick label="Verified Scorer" />}
                    </div>
                    <p className="sg-helper truncate">
                      {fxLabel
                        ? `Match #${fxLabel.matchNumber}: ${fxLabel.team1Name} vs ${fxLabel.team2Name}`
                        : 'All Tournament Matches'}{' '}
                      · {sc.status || 'ACTIVE'}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0 flex-wrap">
                    <a
                      href={buildWhatsappInviteUrl(sc)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#047857]/12 text-[#047857] dark:text-emerald-300 text-[13px] font-extrabold inline-flex items-center gap-1.5"
                      title="Invite by WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </a>

                    {assignableFixtures.length > 0 && (
                      <QuietActionButton
                        type="button"
                        onClick={() => {
                          setAssigningScorer(sc);
                          setAssignFixtureId(sc.fixtureId || '');
                        }}
                      >
                        Assign to matches
                      </QuietActionButton>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        if (!tournamentId) {
                          onStagedScorersChange?.(stagedScorers.filter((x) => x.id !== sc.id));
                        } else if (sc.id) {
                          await api.delete(`/tournament-os/${tournamentId}/scorers/${sc.id}`);
                          await fetchScorers();
                        }
                      }}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-rose-500"
                      aria-label={`Remove ${sc.scorerName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </RescueCard>
      )}

      {/* Quiet Audit & Corrections Toggle (Live Tournaments Only) */}
      {tournamentId && (
        <div>
          <QuietActionButton
            type="button"
            onClick={() => {
              const next = !showAudit;
              setShowAudit(next);
              if (next) void loadAuditLogs();
            }}
          >
            <History className="w-4 h-4 text-[#047857]" />
            <span>{showAudit ? 'Hide Audit & Corrections' : 'View Audit & Corrections Log'}</span>
          </QuietActionButton>

          {showAudit && auditInfo && (
            <RescueCard className="mt-3">
              <div className="space-y-3 text-[13px]">
                <p className="font-bold">
                  {auditInfo.auditLogs.length} event(s) · {auditInfo.scoreCorrections.length} correction(s)
                </p>
                {auditInfo.scoreCorrections.slice(0, 8).map((c: any) => (
                  <p key={c.id} className="text-amber-500 font-semibold">
                    Correction ({c.correctionType}): {c.reason}
                  </p>
                ))}
                <div className="divide-y max-h-40 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
                  {auditInfo.auditLogs.slice(0, 12).map((log: any) => (
                    <div key={log.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{log.action}</span>
                      <span className="sg-helper shrink-0">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </RescueCard>
          )}
        </div>
      )}

      {/* ================= INVITE / ADD SCORER SHEET ================= */}
      {showInviteSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Invite Scorer"
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-5"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="sg-title-screen">Invite Scorer</h3>
              <button
                type="button"
                onClick={() => setShowInviteSheet(false)}
                aria-label="Close invite scorer sheet"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <OptionCard
                layout="tile"
                selected={inviteTab === 'whatsapp'}
                title="WhatsApp Invite"
                description="10-digit mobile"
                onSelect={() => setInviteTab('whatsapp')}
              />
              <OptionCard
                layout="tile"
                selected={inviteTab === 'search'}
                title="Registered Users"
                description="Find existing scorer"
                onSelect={() => setInviteTab('search')}
              />
            </div>

            {errMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-[13px] font-bold text-rose-500">
                {errMsg}
              </div>
            )}

            {inviteTab === 'whatsapp' ? (
              <form onSubmit={handleInviteByPhone} className="space-y-4">
                <FormField label="Scorer Full Name" required>
                  <TextField
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Karthik R"
                  />
                </FormField>
                <FormField label="WhatsApp / Mobile Number" required>
                  <TextField
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={invitePhone}
                    onChange={(e) => setInvitePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit Indian mobile"
                  />
                </FormField>

                {assignableFixtures.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowFixtureScopeInSheet((v) => !v)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#047857] dark:text-emerald-400"
                    >
                      {showFixtureScopeInSheet ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                      Assign to specific match (optional)
                    </button>

                    {showFixtureScopeInSheet && (
                      <div className="pt-2">
                        <FormField label="Match Scope">
                          <SelectField
                            value={fixtureScopeId}
                            onChange={(e) => setFixtureScopeId(e.target.value)}
                          >
                            <option value="">All Tournament Matches</option>
                            {assignableFixtures.map((f) => (
                              <option key={f.id} value={f.id}>
                                Match #{f.matchNumber}: {f.team1Name} vs {f.team2Name} ({f.roundName})
                              </option>
                            ))}
                          </SelectField>
                        </FormField>
                      </div>
                    )}
                  </div>
                )}

                <PrimaryActionButton type="submit">
                  <MessageCircle className="w-5 h-5" /> Allocate &amp; Create WhatsApp Invite
                </PrimaryActionButton>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute left-3.5 top-4 pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  />
                  <TextField
                    value={candidateQuery}
                    onChange={(e) => setCandidateQuery(e.target.value)}
                    placeholder="Search registered users by name or mobile..."
                    className="pl-10"
                  />
                </div>

                <div className="divide-y max-h-64 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
                  {candidates.map((u) => (
                    <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold flex items-center gap-1.5 truncate">
                          <span className="truncate">{u.fullName}</span>
                          {u.isVerified && <VerifiedTick label="Verified Sports Ghuru User" />}
                        </div>
                        <p className="sg-helper truncate">
                          {u.role} {u.maskedPhone ? `· ${u.maskedPhone}` : ''}
                        </p>
                      </div>
                      <QuietActionButton
                        type="button"
                        onClick={async () => {
                          const ok = await handleAssignScorer({
                            userId: u.id,
                            scorerName: u.fullName,
                            fixtureId: fixtureScopeId || null,
                            isVerifiedScorer: u.isVerified,
                          });
                          if (ok) setShowInviteSheet(false);
                        }}
                      >
                        Assign
                      </QuietActionButton>
                    </div>
                  ))}
                  {candidates.length === 0 && (
                    <p className="sg-helper py-4 text-center">No matching users found.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= ASSIGN SCORER TO SPECIFIC MATCHES SHEET ================= */}
      {assigningScorer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Assign Scorer to Matches"
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-5"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="sg-title-section truncate">Assign {assigningScorer.scorerName}</h3>
              <button
                type="button"
                onClick={() => setAssigningScorer(null)}
                aria-label="Close match assignment"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <FormField label="Match Access Scope">
              <SelectField
                value={assignFixtureId}
                onChange={(e) => setAssignFixtureId(e.target.value)}
              >
                <option value="">All Tournament Matches</option>
                {assignableFixtures.map((f) => (
                  <option key={f.id} value={f.id}>
                    Match #{f.matchNumber}: {f.team1Name} vs {f.team2Name} ({f.roundName})
                  </option>
                ))}
              </SelectField>
            </FormField>

            <PrimaryActionButton type="button" onClick={() => void handleSaveMatchAssignment()}>
              Save Assignment
            </PrimaryActionButton>
          </div>
        </div>
      )}
    </div>
  );
};
