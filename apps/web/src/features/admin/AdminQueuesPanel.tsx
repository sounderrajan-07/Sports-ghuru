import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Eye,
  Flag,
  GraduationCap,
  HelpCircle,
  RefreshCw,
  Scale,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../lib/api.js';

export type QueueTabId =
  | 'academies'
  | 'coaches'
  | 'officials'
  | 'claims'
  | 'reports'
  | 'disputes'
  | 'trials';

interface AdminQueuesPanelProps {
  initialTab?: string | null;
  onChanged?: () => void;
}

export const AdminQueuesPanel: React.FC<AdminQueuesPanelProps> = ({ initialTab, onChanged }) => {
  const mapHintToTab = (hint?: string | null): QueueTabId => {
    const h = (hint || '').toUpperCase();
    if (h === 'COACHES') return 'coaches';
    if (h === 'OFFICIALS' || h === 'SCORERS') return 'officials';
    if (h === 'CLAIMS') return 'claims';
    if (h === 'REPORTS') return 'reports';
    if (h === 'UNVERIFIED' || h === 'DISPUTES') return 'disputes';
    if (h === 'TRIALS_24H' || h === 'TRIALS') return 'trials';
    return 'academies';
  };

  const [activeTab, setActiveTab] = useState<QueueTabId>(() => mapHintToTab(initialTab));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [queues, setQueues] = useState<{
    academies: any[];
    coaches: any[];
    officials: any[];
    scorers: any[];
    athleteClaims: any[];
    contentReports: any[];
    matchReports: any[];
    unverifiedMatches: any[];
    staleTrials24h: any[];
  }>({
    academies: [],
    coaches: [],
    officials: [],
    scorers: [],
    athleteClaims: [],
    contentReports: [],
    matchReports: [],
    unverifiedMatches: [],
    staleTrials24h: [],
  });

  // Decision modal for Academies, Coaches, Officials, Scorers, Claims, Reports
  const [decisionModal, setDecisionModal] = useState<{
    kind: 'academy' | 'coach' | 'official' | 'scorer' | 'claim' | 'report';
    item: any;
    action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'RESOLVED' | 'DISMISSED';
    title: string;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Detail drawer/modal
  const [detailItem, setDetailItem] = useState<{ title: string; rows: Array<[string, string]> } | null>(null);

  // Match dispute correction modal
  const [disputeModal, setDisputeModal] = useState<{ match: any; reportId?: string } | null>(null);
  const [disputeForm, setDisputeForm] = useState({
    team1ScoreDisplay: '',
    team2ScoreDisplay: '',
    winnerName: '',
    resultSummary: '',
    reason: '',
    verifyMatch: true,
  });

  useEffect(() => {
    if (initialTab) setActiveTab(mapHintToTab(initialTab));
  }, [initialTab]);

  const loadQueues = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/queues');
      if (res.data?.success && res.data.data) {
        setQueues(res.data.data);
      }
    } catch (err: any) {
      setToast({ type: 'err', text: err?.response?.data?.error?.message || 'Failed to load queues' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueues();
  }, []);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionModal) return;
    const { kind, item, action } = decisionModal;
    const needsReason = action !== 'APPROVE';
    if (needsReason && !reasonText.trim()) {
      showNotice('err', 'Please provide a reason or instructions.');
      return;
    }

    setSaving(true);
    try {
      if (kind === 'academy') {
        if (action === 'APPROVE') await api.post(`/admin/academies/${item.id}/verify`);
        else if (action === 'REJECT') await api.post(`/admin/academies/${item.id}/reject`, { reason: reasonText.trim() });
        else await api.post(`/admin/academies/${item.id}/request-changes`, { instructions: reasonText.trim() });
      } else if (kind === 'coach') {
        await api.post(`/admin/queues/coach/${item.id}/decide`, { decision: action, reason: reasonText.trim() || undefined });
      } else if (kind === 'official') {
        await api.post(`/admin/queues/official/${item.id}/decide`, { decision: action, reason: reasonText.trim() || undefined });
      } else if (kind === 'scorer') {
        await api.post(`/admin/queues/scorer/${item.id}/decide`, { decision: action, reason: reasonText.trim() || undefined });
      } else if (kind === 'claim') {
        await api.patch(`/admin/athlete-claims/${item.id}`, {
          status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          adminNote: reasonText.trim() || undefined,
        });
      } else if (kind === 'report') {
        await api.patch(`/admin/queues/reports/${item.id}/resolve`, {
          status: action,
          resolutionNote: reasonText.trim(),
        });
      }

      setDecisionModal(null);
      setReasonText('');
      showNotice('ok', 'Queue decision saved and owner notified.');
      await loadQueues();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const openDisputeModal = (match: any, reportId?: string) => {
    setDisputeModal({ match, reportId });
    setDisputeForm({
      team1ScoreDisplay: match.team1ScoreDisplay || '',
      team2ScoreDisplay: match.team2ScoreDisplay || '',
      winnerName: match.winnerName || '',
      resultSummary: match.resultSummary || '',
      reason: '',
      verifyMatch: true,
    });
  };

  const handleResolveDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeModal) return;
    if (disputeForm.reason.trim().length < 3) {
      showNotice('err', 'Correction reason is required (min 3 characters).');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/admin/queues/matches/${disputeModal.match.id}/resolve-dispute`, {
        team1ScoreDisplay: disputeForm.team1ScoreDisplay,
        team2ScoreDisplay: disputeForm.team2ScoreDisplay,
        winnerName: disputeForm.winnerName || null,
        resultSummary: disputeForm.resultSummary,
        reason: disputeForm.reason.trim(),
        verifyMatch: disputeForm.verifyMatch,
        reportId: disputeModal.reportId,
      });
      setDisputeModal(null);
      showNotice('ok', 'Match result corrected, audit logged & scorecard updated.');
      await loadQueues();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to resolve dispute');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: QueueTabId; label: string; count: number; Icon: React.FC<{ className?: string }> }> = [
    { id: 'academies', label: 'Academies', count: queues.academies.length, Icon: Building2 },
    { id: 'coaches', label: 'Coaches', count: queues.coaches.length, Icon: GraduationCap },
    { id: 'officials', label: 'Officials & Scorers', count: queues.officials.length + queues.scorers.length, Icon: ShieldCheck },
    { id: 'claims', label: 'Athlete Claims', count: queues.athleteClaims.filter((c) => c.status === 'PENDING').length, Icon: UserCheck },
    { id: 'reports', label: 'Reported Content', count: queues.contentReports.filter((r) => r.status === 'OPEN').length, Icon: Flag },
    { id: 'disputes', label: 'Match Disputes', count: queues.unverifiedMatches.length + queues.matchReports.filter((r) => r.status === 'OPEN').length, Icon: Scale },
    { id: 'trials', label: 'Trials > 24h', count: queues.staleTrials24h.length, Icon: CalendarClock },
  ];

  const renderStatusPill = (status: string) => {
    const s = (status || '').toUpperCase();
    const cls =
      s === 'APPROVED' || s === 'RESOLVED' || s === 'VERIFIED'
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : s === 'REJECTED' || s === 'DISMISSED'
          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${cls}`}>{s || 'PENDING'}</span>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Verification, Moderation &amp; Dispute Queues</h2>
          <p className="text-xs text-slate-400">
            Unified review queue for academies, coaches, officials, scorers, athlete claims, reported content, match disputes, and overdue trials.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQueues}
          disabled={loading}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Queues
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            toast.type === 'ok'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Responsive Scrollable Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.Icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[44px] shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-colors ${
                active
                  ? 'bg-[#064E3B] border-[#10B981]/60 text-[#A3E635]'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-slate-950/70 text-slate-200 tabular-nums">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
          Loading verification queues...
        </div>
      ) : (
        <div className="space-y-3">
          {/* 1. ACADEMIES */}
          {activeTab === 'academies' &&
            (queues.academies.length === 0 ? (
              <EmptyQueue text="No pending academy verifications." />
            ) : (
              queues.academies.map((ac) => (
                <div key={ac.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-white truncate">{ac.name}</h3>
                      {renderStatusPill(ac.verificationStatus)}
                    </div>
                    <p className="text-xs text-slate-400">
                      Owner: {ac.owner?.fullName || 'Unknown'} ({ac.owner?.email || ac.owner?.phone || 'N/A'}) • Sports: {(ac.sports || []).join(', ') || 'General'}
                    </p>
                    {ac.rejectionReason && (
                      <p className="text-xs text-amber-300">Note: {ac.rejectionReason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDetailItem({
                          title: ac.name,
                          rows: [
                            ['Status', ac.verificationStatus],
                            ['Owner', ac.owner?.fullName || 'N/A'],
                            ['Phone', ac.owner?.phone || 'N/A'],
                            ['Email', ac.owner?.email || 'N/A'],
                            ['Sports', (ac.sports || []).join(', ')],
                            ['Locations', String(ac.locations?.length || 0)],
                          ],
                        })
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'academy', item: ac, action: 'APPROVE', title: `Approve ${ac.name}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'academy', item: ac, action: 'REQUEST_INFO', title: `Request Info: ${ac.name}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'academy', item: ac, action: 'REJECT', title: `Reject ${ac.name}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            ))}

          {/* 2. COACHES */}
          {activeTab === 'coaches' &&
            (queues.coaches.length === 0 ? (
              <EmptyQueue text="No coaches waiting for verification." />
            ) : (
              queues.coaches.map((c) => (
                <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-white">{c.fullName}</h3>
                      {renderStatusPill(c.verificationStatus || (c.isVerified ? 'APPROVED' : 'PENDING'))}
                    </div>
                    <p className="text-xs text-slate-400">
                      {c.sport} • {c.specialisation} • {c.experienceYears} yrs • {c.city}
                    </p>
                    {c.reviewNotes && <p className="text-xs text-amber-300">Note: {c.reviewNotes}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDetailItem({
                          title: c.fullName,
                          rows: [
                            ['Sport', c.sport],
                            ['Specialisation', c.specialisation],
                            ['Qualifications', (c.qualifications || []).join(', ') || 'None listed'],
                            ['Phone', c.contactPhone],
                            ['Email', c.contactEmail],
                            ['City / Locality', `${c.city} / ${c.locality}`],
                          ],
                        })
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'coach', item: c, action: 'APPROVE', title: `Verify Coach: ${c.fullName}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'coach', item: c, action: 'REQUEST_INFO', title: `Request Info: ${c.fullName}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionModal({ kind: 'coach', item: c, action: 'REJECT', title: `Reject Coach: ${c.fullName}` })}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            ))}

          {/* 3. OFFICIALS & SCORERS */}
          {activeTab === 'officials' && (
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Match Officials ({queues.officials.length})</h3>
              {queues.officials.length === 0 ? (
                <EmptyQueue text="No pending official verifications." />
              ) : (
                queues.officials.map((o) => (
                  <div key={o.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-white">{o.fullName}</h4>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">{o.primaryRole}</span>
                        {renderStatusPill(o.verificationStatus || 'PENDING')}
                      </div>
                      <p className="text-xs text-slate-400">
                        {o.city} • Cert: {o.certification || 'N/A'} • {o.experienceYears} yrs
                      </p>
                      {o.reviewNotes && <p className="text-xs text-amber-300">Note: {o.reviewNotes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'official', item: o, action: 'APPROVE', title: `Verify Official: ${o.fullName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'official', item: o, action: 'REQUEST_INFO', title: `Request Info: ${o.fullName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <HelpCircle className="w-3.5 h-3.5" /> Request Info
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'official', item: o, action: 'REJECT', title: `Reject Official: ${o.fullName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}

              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 pt-2">Certified Scorers ({queues.scorers.length})</h3>
              {queues.scorers.length === 0 ? (
                <EmptyQueue text="No pending scorer verifications." />
              ) : (
                queues.scorers.map((s) => (
                  <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-white">{s.scorerName}</h4>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">{s.sport}</span>
                        {renderStatusPill(s.verificationStatus || 'PENDING')}
                      </div>
                      <p className="text-xs text-slate-400">
                        {s.city} • ₹{s.rateInrPerMatch}/match • {s.experienceYears} yrs
                      </p>
                      {s.reviewNotes && <p className="text-xs text-amber-300">Note: {s.reviewNotes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'scorer', item: s, action: 'APPROVE', title: `Verify Scorer: ${s.scorerName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'scorer', item: s, action: 'REQUEST_INFO', title: `Request Info: ${s.scorerName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <HelpCircle className="w-3.5 h-3.5" /> Request Info
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'scorer', item: s, action: 'REJECT', title: `Reject Scorer: ${s.scorerName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 4. ATHLETE CLAIMS */}
          {activeTab === 'claims' &&
            (queues.athleteClaims.length === 0 ? (
              <EmptyQueue text="No athlete claims or verification requests." />
            ) : (
              queues.athleteClaims.map((cl) => (
                <div key={cl.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-sm text-white">{cl.athleteProfile?.displayName || 'Athlete'}</h4>
                      <span className="text-[11px] font-mono text-slate-400">{cl.athleteProfile?.athleteCode}</span>
                      {renderStatusPill(cl.status)}
                    </div>
                    <p className="text-xs text-slate-400">
                      Type: {cl.requestType} • Contact: {cl.requesterPhone || cl.requesterEmail || 'N/A'}
                    </p>
                    {cl.notes && <p className="text-xs text-slate-300">{cl.notes}</p>}
                  </div>
                  {cl.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'claim', item: cl, action: 'APPROVE', title: `Approve Claim: ${cl.athleteProfile?.displayName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'claim', item: cl, action: 'REJECT', title: `Reject Claim: ${cl.athleteProfile?.displayName}` })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            ))}

          {/* 5. REPORTED CONTENT */}
          {activeTab === 'reports' &&
            (queues.contentReports.length === 0 ? (
              <EmptyQueue text="No reported content or comments." />
            ) : (
              queues.contentReports.map((rp) => (
                <div key={rp.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black uppercase px-2 py-0.5 rounded bg-slate-800 text-cyan-300">{rp.resourceType}</span>
                      <span className="text-xs font-bold text-white">{rp.reason}</span>
                      {renderStatusPill(rp.status)}
                    </div>
                    <p className="text-xs text-slate-400">Resource ID: {rp.resourceId} {rp.details ? `• ${rp.details}` : ''}</p>
                    {rp.resolutionNote && <p className="text-xs text-emerald-300">Resolution: {rp.resolutionNote}</p>}
                  </div>
                  {rp.status === 'OPEN' && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'report', item: rp, action: 'RESOLVED', title: 'Resolve Content Report' })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionModal({ kind: 'report', item: rp, action: 'DISMISSED', title: 'Dismiss Content Report' })}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            ))}

          {/* 6. MATCH DISPUTES & UNVERIFIED RESULTS */}
          {activeTab === 'disputes' && (
            <div className="space-y-4">
              {queues.matchReports.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Official Match Reports &amp; Disputes</h3>
                  {queues.matchReports.map((mr) => {
                    const linkedMatch = queues.unverifiedMatches.find((m) => m.id === mr.matchId);
                    return (
                      <div key={mr.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-white">{mr.reportType}</span>
                            {renderStatusPill(mr.status)}
                          </div>
                          <p className="text-xs text-slate-400">Reporter: {mr.reporterName} ({mr.reporterRole}) • Match: {mr.matchId}</p>
                          <p className="text-xs text-slate-300">{mr.summary}</p>
                        </div>
                        {mr.status !== 'RESOLVED' && linkedMatch && (
                          <button
                            type="button"
                            onClick={() => openDisputeModal(linkedMatch, mr.id)}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0"
                          >
                            Correct &amp; Verify Match
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Unverified Match Results ({queues.unverifiedMatches.length})</h3>
              {queues.unverifiedMatches.length === 0 ? (
                <EmptyQueue text="All completed matches are verified." />
              ) : (
                queues.unverifiedMatches.map((m) => (
                  <div key={m.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">{m.sport}</span>
                        <h4 className="font-bold text-sm text-white">
                          {m.team1Name} ({m.team1ScoreDisplay}) vs {m.team2Name} ({m.team2ScoreDisplay})
                        </h4>
                        {renderStatusPill(m.status)}
                      </div>
                      <p className="text-xs text-slate-400">
                        Winner: {m.winnerName || 'Pending'} • {m.resultSummary || m.venue}
                      </p>
                      {m.corrections?.length > 0 && (
                        <p className="text-[11px] text-amber-300">
                          Last correction: {m.corrections[0].reason}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openDisputeModal(m)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#064E3B] hover:bg-emerald-800 text-[#A3E635] text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
                    >
                      <Scale className="w-3.5 h-3.5" /> Correct / Verify Result
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. TRIAL ENQUIRIES OLDER THAN 24H */}
          {activeTab === 'trials' &&
            (queues.staleTrials24h.length === 0 ? (
              <EmptyQueue text="No unanswered trial enquiries older than 24 hours." />
            ) : (
              queues.staleTrials24h.map((tr) => {
                const ageHrs = Math.round((Date.now() - new Date(tr.createdAt).getTime()) / (1000 * 60 * 60));
                return (
                  <div key={tr.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-white">{tr.participantName || tr.playerName}</h4>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> {ageHrs}h overdue
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Academy: {tr.academy?.name || 'N/A'} • Sport: {tr.sport} • Phone: {tr.guardianPhone || tr.playerPhone || 'N/A'}
                      </p>
                    </div>
                  </div>
                );
              })
            ))}
        </div>
      )}

      {/* DECISION MODAL (Approve / Reject / Request Info / Resolve Report) */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmDecision} className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">{decisionModal.title}</h3>
              <button type="button" onClick={() => setDecisionModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {decisionModal.action === 'APPROVE' ? 'Optional review note' : 'Reason / Instructions (shown to owner) *'}
              </label>
              <textarea
                rows={3}
                required={decisionModal.action !== 'APPROVE'}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Enter clear reason or verification notes..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black"
              >
                {saving ? 'Saving...' : 'Confirm Decision'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DETAIL MODAL */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">{detailItem.title}</h3>
              <button type="button" onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-800">
              {detailItem.rows.map(([k, v]) => (
                <div key={k} className="py-2 flex justify-between gap-3 text-xs">
                  <span className="text-slate-400 font-bold">{k}</span>
                  <span className="text-white text-right break-all">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MATCH DISPUTE CORRECTION MODAL */}
      {disputeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleResolveDispute} className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                Resolve Dispute: {disputeModal.match.team1Name} vs {disputeModal.match.team2Name}
              </h3>
              <button type="button" onClick={() => setDisputeModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">{disputeModal.match.team1Name} Score</label>
                <input
                  type="text"
                  value={disputeForm.team1ScoreDisplay}
                  onChange={(e) => setDisputeForm({ ...disputeForm, team1ScoreDisplay: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">{disputeModal.match.team2Name} Score</label>
                <input
                  type="text"
                  value={disputeForm.team2ScoreDisplay}
                  onChange={(e) => setDisputeForm({ ...disputeForm, team2ScoreDisplay: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Winner Name</label>
              <input
                type="text"
                value={disputeForm.winnerName}
                onChange={(e) => setDisputeForm({ ...disputeForm, winnerName: e.target.value })}
                placeholder="Team name or leave blank for tie"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Result Summary</label>
              <input
                type="text"
                value={disputeForm.resultSummary}
                onChange={(e) => setDisputeForm({ ...disputeForm, resultSummary: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Mandatory Correction Reason *</label>
              <textarea
                rows={2}
                required
                value={disputeForm.reason}
                onChange={(e) => setDisputeForm({ ...disputeForm, reason: e.target.value })}
                placeholder="e.g., Official scorecard verified by match referee"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={disputeForm.verifyMatch}
                onChange={(e) => setDisputeForm({ ...disputeForm, verifyMatch: e.target.checked })}
              />
              Mark match as VERIFIED and recompute tournament standings
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeModal(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black"
              >
                {saving ? 'Applying...' : 'Apply Correction'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const EmptyQueue: React.FC<{ text: string }> = ({ text }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
    {text}
  </div>
);
