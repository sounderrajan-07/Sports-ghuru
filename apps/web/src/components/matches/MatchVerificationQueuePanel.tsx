import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.js';
import { MatchStatus } from '../ui/MatchStatus.js';

interface QueueMatch {
  id: string;
  title: string;
  sport: string;
  format: string;
  status: string;
  isVerified: boolean;
  team1Name: string;
  team2Name: string;
  team1ScoreDisplay: string;
  team2ScoreDisplay: string;
  winnerName?: string | null;
  resultSummary?: string | null;
  verificationNotes?: string | null;
  submittedAt?: string | null;
  verifiedAt?: string | null;
  venue?: string | null;
  updatedAt: string;
  events?: any[];
  corrections?: any[];
  reports?: any[];
  refereeName?: string | null;
  umpire1Name?: string | null;
  umpire2Name?: string | null;
  scorerName?: string | null;
  _count?: { events: number; corrections: number; lineups: number };
}

export const MatchVerificationQueuePanel: React.FC = () => {
  const toast = useToast();
  const [filter, setFilter] = useState<'RESULT_PENDING_APPROVAL' | 'COMPLETED' | 'VERIFIED' | 'ALL'>(
    'RESULT_PENDING_APPROVAL'
  );
  const [matches, setMatches] = useState<QueueMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<QueueMatch | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveNotes, setApproveNotes] = useState<Record<string, string>>({});

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/matches/verification/queue?status=${filter}`);
      if (res.data.success) {
        setMatches(res.data.data || []);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Could not load verification queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, [filter]);

  const handleApprove = async (m: QueueMatch) => {
    setBusyId(m.id);
    try {
      const notes = (approveNotes[m.id] || '').trim();
      const res = await api.post(`/matches/${m.id}/verify`, {
        action: 'APPROVE',
        isVerified: true,
        notes: notes || 'Verified and approved for official career statistics.',
      });
      if (res.data.success) {
        toast.success(`Match "${m.title}" verified & locked!`);
        await loadQueue();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (reason.length < 3) {
      toast.warning('Please enter a clear rejection reason (minimum 3 characters).');
      return;
    }
    setBusyId(rejectTarget.id);
    try {
      const res = await api.post(`/matches/${rejectTarget.id}/verify`, {
        action: 'REJECT',
        isVerified: false,
        reason,
      });
      if (res.data.success) {
        toast.info(`Match "${rejectTarget.title}" returned to LIVE for correction.`);
        setRejectTarget(null);
        setRejectReason('');
        await loadQueue();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Rejection failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" /> Official Match Result Verification Queue
          </h3>
          <p className="text-xs text-slate-400">
            Review submitted match summaries, event correction audit logs, and approve or return results to scorers.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Queue
        </button>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'RESULT_PENDING_APPROVAL', label: 'Pending Approval' },
            { id: 'COMPLETED', label: 'Completed Unverified' },
            { id: 'VERIFIED', label: 'Verified & Locked' },
            { id: 'ALL', label: 'All Reviewable' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              filter === tab.id
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-slate-900/60 border border-slate-800 rounded-2xl">
          Loading match verification queue...
        </div>
      ) : matches.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-slate-900/60 border border-slate-800 rounded-2xl">
          No matches in this verification view.
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((m) => (
            <div
              key={m.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                      {m.sport} • {m.format}
                    </span>
                    <MatchStatus status={m.status} isVerified={m.isVerified} />
                    {m.submittedAt && (
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Submitted {new Date(m.submittedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <h4 className="font-black text-base text-white mt-1.5">{m.title}</h4>
                  <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-3">
                    <span>
                      <strong className="text-white">{m.team1Name}:</strong> {m.team1ScoreDisplay || '—'}
                    </span>
                    <span className="text-slate-600">vs</span>
                    <span>
                      <strong className="text-white">{m.team2Name}:</strong> {m.team2ScoreDisplay || '—'}
                    </span>
                  </div>
                  {m.resultSummary && (
                    <div className="text-xs text-emerald-300 font-semibold mt-1">{m.resultSummary}</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/matches/${m.id}`}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Full Scorecard
                  </Link>
                  {!m.isVerified && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleApprove(m)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Verify
                      </button>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => {
                          setRejectTarget(m);
                          setRejectReason('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-black inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject &amp; Return
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!m.isVerified && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Optional verification approval notes..."
                    value={approveNotes[m.id] || ''}
                    onChange={(e) => setApproveNotes((p) => ({ ...p, [m.id]: e.target.value }))}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
              )}

              {m.verificationNotes && (
                <div className="text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2">
                  <strong className="text-slate-400">Official Note:</strong> {m.verificationNotes}
                </div>
              )}

              {/* Assigned Officials & Scorer */}
              {(m.refereeName || m.umpire1Name || m.umpire2Name || m.scorerName) && (
                <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                  {m.refereeName && <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">Referee: <strong className="text-white">{m.refereeName}</strong></span>}
                  {m.umpire1Name && <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">Umpire 1: <strong className="text-white">{m.umpire1Name}</strong></span>}
                  {m.umpire2Name && <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">Umpire 2: <strong className="text-white">{m.umpire2Name}</strong></span>}
                  {m.scorerName && <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">Scorer: <strong className="text-white">{m.scorerName}</strong></span>}
                </div>
              )}

              {/* Official Reports / Disputes */}
              {Array.isArray(m.reports) && m.reports.length > 0 && (
                <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-black text-rose-300 flex items-center gap-1.5 uppercase">
                    <AlertTriangle className="w-3.5 h-3.5" /> Official Reports &amp; Disputes ({m.reports.length})
                  </div>
                  <div className="space-y-1.5">
                    {m.reports.map((rep: any) => (
                      <div key={rep.id} className="text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 rounded-lg px-2.5 py-1.5">
                        <div>
                          <span className="font-black text-rose-300">{rep.reportType}</span> by {rep.reporterName}: {rep.summary}
                          <span className="ml-2 text-xs text-cyan-300 font-bold">[{rep.status}]</span>
                        </div>
                        {rep.status === 'OPEN' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/matches/reports/${rep.id}/resolve`, {
                                  status: 'RESOLVED',
                                  resolutionNotes: 'Reviewed during verification',
                                });
                                toast.success('Report resolved.');
                                loadQueue();
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black text-xs"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/matches/reports/${rep.id}/resolve`, {
                                  status: 'DISMISSED',
                                  resolutionNotes: 'Dismissed by reviewer',
                                });
                                toast.info('Report dismissed.');
                                loadQueue();
                              }}
                              className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold text-xs"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Event Correction History */}
              {Array.isArray(m.corrections) && m.corrections.length > 0 && (
                <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5 uppercase">
                    <History className="w-3.5 h-3.5" /> Correction &amp; Undo Audit History ({m.corrections.length})
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {m.corrections.slice(0, 6).map((c: any) => (
                      <div key={c.id} className="text-xs text-slate-300 flex items-center justify-between gap-2">
                        <span>
                          <span className="font-bold text-amber-200">{c.actionType}</span>: {c.reason}
                        </span>
                        <span className="text-xs text-slate-500 shrink-0">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-black text-white text-sm">Return Match Result for Correction</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Returning <strong>{rejectTarget.title}</strong> re-opens it to LIVE status so the scorer can correct events and resubmit.
                </p>
              </div>
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for returning result (e.g. Over 4 wide run misrecorded as bye)..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={handleReject}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black"
              >
                Return to Scorer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
