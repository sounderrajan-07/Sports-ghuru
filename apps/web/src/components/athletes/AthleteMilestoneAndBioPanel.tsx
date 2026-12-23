import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Shield, Sparkles } from 'lucide-react';
import { api } from '../../lib/api.js';
import { renderMilestonePosterCanvas } from '../../lib/scorecardEngine.js';

interface Props {
  athleteId: string;
  athleteCode?: string | null;
  onBioApproved?: (bioEn: string) => void;
}

export const AthleteMilestoneAndBioPanel: React.FC<Props> = ({ athleteId, athleteCode, onBioApproved }) => {
  const [milestones, setMilestones] = useState<any[]>([]);
  const [draft, setDraft] = useState<{ pendingBioEn?: string; pendingBioTa?: string; providerMode?: string } | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!athleteId) return;
    api.get(`/ai-studio/athletes/${athleteId}/milestones`)
      .then((res) => { if (res.data?.success) setMilestones(res.data.data?.milestones || []); })
      .catch(() => {});
  }, [athleteId]);

  const handleGenerateBio = async () => {
    setLoadingDraft(true);
    setMsg('');
    try {
      const res = await api.post(`/ai-studio/athletes/${athleteId}/bio-draft`);
      if (res.data?.success) setDraft(res.data.data);
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Failed to draft bio');
    } finally {
      setLoadingDraft(false);
    }
  };

  const handleApproveBio = async () => {
    if (!draft) return;
    const res = await api.post(`/ai-studio/athletes/${athleteId}/bio-approve`, {
      bioEn: draft.pendingBioEn,
      bioTa: draft.pendingBioTa,
    });
    if (res.data?.success) {
      setMsg('EN & தமிழ் Bio approved and published!');
      onBioApproved?.(res.data.data.bio || '');
      setDraft(null);
    }
  };

  const downloadMilestone = async (m: any) => {
    const canvas = await renderMilestonePosterCanvas(m);
    const a = document.createElement('a');
    a.download = `sportsghuru-milestone-${(m.type || 'award').toLowerCase()}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* AI Bio Draft EN/TA with Athlete Approval */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#A3E635]" /> AI Bio Draft (EN + தமிழ்)
          </div>
          <button
            type="button"
            disabled={loadingDraft}
            onClick={handleGenerateBio}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold"
          >
            {loadingDraft ? 'Drafting...' : 'Draft EN/TA Bio'}
          </button>
        </div>

        {draft && (
          <div className="space-y-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-amber-300 font-bold">
              {draft.providerMode === 'AI_TEXT_SERVICE' ? 'AI Draft' : 'Deterministic Bio Draft (Approval Required)'}
            </div>
            <textarea
              rows={2}
              value={draft.pendingBioEn || ''}
              onChange={(e) => setDraft({ ...draft, pendingBioEn: e.target.value })}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white"
            />
            <textarea
              rows={2}
              value={draft.pendingBioTa || ''}
              onChange={(e) => setDraft({ ...draft, pendingBioTa: e.target.value })}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white"
            />
            <button
              type="button"
              onClick={handleApproveBio}
              className="px-3 py-1.5 rounded-lg bg-[#10B981] text-slate-950 font-black inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Publish Bio
            </button>
          </div>
        )}
        {msg && <p className="text-emerald-300 font-bold">{msg}</p>}
      </div>

      {/* Auto Milestone Posters from Real Match Stats */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="font-black text-white flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" /> Auto Milestone Posters ({milestones.length})
          </div>
          {athleteCode && (
            <span className="font-mono text-[11px] text-emerald-300 flex items-center gap-1">
              <Shield className="w-3 h-3" /> {athleteCode}
            </span>
          )}
        </div>
        {milestones.length === 0 ? (
          <p className="text-slate-400">
            Milestone posters (50/100, 5-wicket haul, Super Raid, Hat-Trick) appear automatically after verified match performances.
          </p>
        ) : (
          <div className="space-y-2">
            {milestones.map((m) => (
              <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-black text-amber-300">{m.title} • {m.metricValue}</div>
                  <div className="text-[11px] text-slate-400">{m.sport} • {m.matchTitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadMilestone(m)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" /> Poster PNG
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
