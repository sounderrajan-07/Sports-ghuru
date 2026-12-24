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
  const [aiLang, setAiLang] = useState<'en' | 'ta' | 'tanglish'>('en');
  const [aiQuestion, setAiQuestion] = useState('Why did my performance improve or decline?');
  const [aiResult, setAiResult] = useState<any>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [optInBusy, setOptInBusy] = useState(false);
  const [guardianChecked, setGuardianChecked] = useState(false);
  const [careerSport, setCareerSport] = useState('Cricket');
  const [careerData, setCareerData] = useState<any>(null);

  const askAthleteAi = async () => {
    if (!athleteId) return;
    setAiBusy(true);
    try {
      const res = await api.post(`/ai-studio/athlete-intelligence/${athleteId}/ask`, { question: aiQuestion, lang: aiLang });
      if (res.data?.success) setAiResult(res.data.data);
    } catch {
      /* ignore */
    } finally {
      setAiBusy(false);
    }
  };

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

      {/* Athlete Intelligence AI ("Why did my performance improve or decline?") */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-cyan-400" /> Athlete Intelligence AI
          </div>
          <div className="flex gap-1">
            {(['en', 'ta', 'tanglish'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setAiLang(l)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                  aiLang === l ? 'bg-cyan-400 text-slate-950' : 'bg-slate-950 text-slate-400 border border-slate-800'
                }`}
              >
                {l === 'ta' ? 'தமிழ்' : l}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={aiQuestion}
            onChange={(e) => setAiQuestion(e.target.value)}
            className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <button
            type="button"
            disabled={aiBusy}
            onClick={() => void askAthleteAi()}
            className="min-h-[38px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black"
          >
            {aiBusy ? 'Analyzing...' : 'Ask AI'}
          </button>
        </div>
        {aiResult?.data && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex flex-wrap justify-between gap-1 text-[10px] font-bold">
              <span className={aiResult.data.dataReadiness === 'THIN_DATA' ? 'text-amber-300' : 'text-emerald-300'}>
                {aiResult.data.dataReadiness} · {aiResult.data.matchesAnalyzed} match(es)
              </span>
              <span className="text-slate-400">{aiResult.label}</span>
            </div>
            <p className="text-white leading-relaxed">{aiResult.data.answer}</p>
            {Array.isArray(aiResult.data.whatToRecordNext) && (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                {aiResult.data.whatToRecordNext.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Talent Discovery Opt-In & Sourced Career Advisor */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="font-black text-white">Talent Discovery Consent &amp; Career Pathways</div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-slate-300">
            <input type="checkbox" checked={guardianChecked} onChange={(e) => setGuardianChecked(e.target.checked)} />
            <span>Guardian consent (required if minor)</span>
          </label>
          <button
            type="button"
            disabled={optInBusy}
            onClick={async () => {
              setOptInBusy(true);
              try {
                await api.patch(`/ai-studio/talent-discovery/${athleteId}/opt-in`, { optedIn: true, guardianConsent: guardianChecked });
                setMsg('Opted in to Talent Discovery (phone/email stay hidden).');
              } catch (err: any) {
                setMsg(err?.response?.data?.error?.message || 'Opt-in requires guardian consent for minors.');
              } finally {
                setOptInBusy(false);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
          >
            Opt In to Discovery
          </button>
          <button
            type="button"
            disabled={optInBusy}
            onClick={async () => {
              setOptInBusy(true);
              try {
                await api.patch(`/ai-studio/talent-discovery/${athleteId}/opt-in`, { optedIn: false });
                setMsg('Opted out of Talent Discovery.');
              } finally {
                setOptInBusy(false);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-bold"
          >
            Opt Out
          </button>
        </div>

        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap gap-2">
            <select value={careerSport} onChange={(e) => setCareerSport(e.target.value)} className="min-h-[36px] px-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white">
              {['Cricket', 'Football', 'Kabaddi', 'Badminton', 'Basketball', 'Volleyball', 'Tennis'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={async () => {
                const res = await api.post('/ai-studio/career-advisor/pathways', { sport: careerSport, lang: aiLang });
                if (res.data?.success) setCareerData(res.data.data);
              }}
              className="min-h-[36px] px-3 rounded-lg bg-amber-400 text-slate-950 font-black"
            >
              View Sourced Pathways
            </button>
          </div>
          {careerData?.data && (
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <p className="text-[10px] text-amber-300 font-bold">{careerData.data.disclaimer}</p>
              {careerData.data.pathways.map((p: any, i: number) => (
                <div key={i} className="text-slate-300">
                  <span className="font-bold text-white">{p.title}</span> — {p.organization} (reviewed {p.lastReviewed})
                </div>
              ))}
            </div>
          )}
        </div>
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
