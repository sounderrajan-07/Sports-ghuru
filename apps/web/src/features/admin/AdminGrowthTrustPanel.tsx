import React, { useEffect, useState } from 'react';
import { ShieldAlert, TrendingUp, AlertTriangle, CheckCircle2, Download, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api.js';
import type { AdminSectionId } from './AdminShell.js';

interface Props {
  onDrillDown: (section: AdminSectionId) => void;
}

export const AdminGrowthTrustPanel: React.FC<Props> = ({ onDrillDown }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<any>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const askAi = async (q?: string) => {
    const query = (q ?? aiQuestion).trim();
    if (!query) return;
    setAiQuestion(query);
    setAiBusy(true);
    try {
      const res = await api.post('/ai-studio/admin-intelligence/ask', { question: query, lang: 'en' });
      if (res.data?.success) setAiAnswer(res.data.data);
    } catch {
      /* ignore */
    } finally {
      setAiBusy(false);
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/growth-trust');
      if (res.data?.success) setData(res.data.data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolveDispute = async (matchId: string, reportId: string) => {
    try {
      await api.post(`/admin/queues/matches/${matchId}/resolve-dispute`, {
        action: 'CONFIRM_RESULT',
        reason: 'Reviewed and confirmed by Admin Trust Centre',
        reportId,
      });
      setStatusMsg('Match dispute resolved and logged to AuditLog.');
      await load();
    } catch (err: any) {
      setStatusMsg(err?.response?.data?.error?.message || 'Failed to resolve dispute.');
    }
  };

  const resolveContentReport = async (reportId: string) => {
    try {
      await api.patch(`/admin/queues/reports/${reportId}/resolve`, {
        status: 'RESOLVED',
        resolutionNote: 'Handled via Trust Centre',
      });
      setStatusMsg('Content report resolved.');
      await load();
    } catch {
      setStatusMsg('Failed to resolve content report.');
    }
  };

  if (loading) {
    return <div className="p-6 text-xs text-slate-400">Loading Growth Funnel & Trust Centre...</div>;
  }

  const funnel = data?.funnel || { trials: {}, tournaments: {}, content: {} };
  const trust = data?.trust || { duplicateAccounts: [], suspiciousMatches: [], openMatchDisputes: [], openContentReports: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" /> Growth Funnel & Trust Centre
          </h2>
          <p className="text-xs text-slate-400">Live platform metrics (click any card to drill into its list) & integrity flags.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['trials', 'tournaments', 'users'].map((ds) => (
            <a
              key={ds}
              href={`/api/v1/admin/exports/${ds}?format=csv`}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 hover:border-emerald-500/40 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export {ds}
            </a>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {statusMsg}
        </div>
      )}

      {/* ADMIN INTELLIGENCE Q&A */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">Admin Intelligence Q&A (Live DB Queries Only)</h3>
          <div className="flex flex-wrap gap-1.5">
            {[
              'Which tournaments have incomplete results?',
              'What verifications are pending?',
              'Any open disputes?',
              'How is the trial funnel?',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void askAi(chip)}
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-400/50 text-[10px] font-bold text-cyan-300"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askAi();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            value={aiQuestion}
            onChange={(e) => setAiQuestion(e.target.value)}
            placeholder="Ask in plain language (e.g. Which tournaments have incomplete results?)"
            className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <button
            type="submit"
            disabled={aiBusy}
            className="min-h-[40px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black"
          >
            {aiBusy ? 'Querying...' : 'Ask'}
          </button>
        </form>
        {aiAnswer?.data && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-white">{aiAnswer.data.answer}</p>
              <span className="text-[10px] text-amber-300 font-bold uppercase">{aiAnswer.label}</span>
            </div>
            {aiAnswer.data.drillDownSection && (
              <button
                type="button"
                onClick={() => onDrillDown(aiAnswer.data.drillDownSection)}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-[11px] flex items-center gap-1"
              >
                {aiAnswer.data.drillDownLabel || 'Open list'} <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* FUNNEL CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onDrillDown('trials')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-4 space-y-2 transition"
        >
          <p className="text-[11px] font-black uppercase text-emerald-400 flex items-center justify-between">
            Trial → Admission Funnel <ExternalLink className="w-3.5 h-3.5" />
          </p>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-white">{funnel.trials.enquiriesTotal ?? 0}</p>
              <p className="text-[10px] text-slate-400">Enquiries</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-amber-300">{funnel.trials.approvedTrials ?? 0}</p>
              <p className="text-[10px] text-slate-400">Trials</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-emerald-400">{funnel.trials.enrolledAdmissions ?? 0}</p>
              <p className="text-[10px] text-slate-400">Admissions</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown('tournaments')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-amber-400/40 rounded-2xl p-4 space-y-2 transition"
        >
          <p className="text-[11px] font-black uppercase text-amber-400 flex items-center justify-between">
            Tournament → Publish Funnel <ExternalLink className="w-3.5 h-3.5" />
          </p>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-slate-300">{funnel.tournaments.draftsTotal ?? 0}</p>
              <p className="text-[10px] text-slate-400">Drafts</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-white">{funnel.tournaments.publishedTotal ?? 0}</p>
              <p className="text-[10px] text-slate-400">Published</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-emerald-400">{funnel.tournaments.completedTotal ?? 0}</p>
              <p className="text-[10px] text-slate-400">Completed</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown('news')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-cyan-400/40 rounded-2xl p-4 space-y-2 transition"
        >
          <p className="text-[11px] font-black uppercase text-cyan-400 flex items-center justify-between">
            Content, AI & Shares <ExternalLink className="w-3.5 h-3.5" />
          </p>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-white">{funnel.content.articlesPublished ?? 0}</p>
              <p className="text-[10px] text-slate-400">Published</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-amber-300">{funnel.content.aiDraftsPending ?? 0}</p>
              <p className="text-[10px] text-slate-400">In Review</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-2">
              <p className="text-lg font-black text-emerald-400">{funnel.content.sharesAndBroadcasts ?? 0}</p>
              <p className="text-[10px] text-slate-400">Broadcasts</p>
            </div>
          </div>
        </button>
      </div>

      {/* TRUST & DISPUTE FLAGS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            Open Match Disputes ({trust.openMatchDisputes.length})
          </h3>
          {trust.openMatchDisputes.length === 0 ? (
            <p className="text-xs text-slate-400">No open match disputes.</p>
          ) : (
            <div className="space-y-2">
              {trust.openMatchDisputes.map((d: any) => (
                <div key={d.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-white">{d.match?.title || d.matchId}</p>
                    <p className="text-[11px] text-rose-300">{d.reason || d.description || 'Flagged dispute'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => resolveDispute(d.matchId, d.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-[11px] shrink-0"
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </div>
          )}

          {trust.openContentReports.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <p className="text-xs font-black text-amber-300">Open Content Reports ({trust.openContentReports.length})</p>
              {trust.openContentReports.map((r: any) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-300">{r.reason}</span>
                  <button
                    type="button"
                    onClick={() => resolveContentReport(r.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold text-[11px]"
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Fake-Score & Duplicate Detection ({trust.suspiciousMatches.length + trust.duplicateAccounts.length})
          </h3>
          {trust.suspiciousMatches.length === 0 && trust.duplicateAccounts.length === 0 ? (
            <p className="text-xs text-slate-400">No suspicious match scores or duplicate phone accounts flagged.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {trust.suspiciousMatches.map((m: any) => (
                <div key={m.id} className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/30 text-xs">
                  <p className="font-bold text-white">{m.title} ({m.sport})</p>
                  <p className="text-[11px] text-amber-300">{m.reasons.join(' · ')}</p>
                </div>
              ))}
              {trust.duplicateAccounts.map((dup: any, idx: number) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-950 border border-rose-500/30 text-xs">
                  <p className="font-bold text-rose-300">Duplicate phone ({dup.phoneMasked}) — {dup.count} accounts</p>
                  <p className="text-[11px] text-slate-400">{dup.users.map((u: any) => u.fullName).join(', ')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
