import React, { useEffect, useState } from 'react';
import { Bell, FileText, MessageCircle, Search, ShieldAlert, Sparkles, Users } from 'lucide-react';
import { api } from '../../lib/api.js';

export const CoachToolsProPanel: React.FC<{ athleteLinks?: any[] }> = ({ athleteLinks = [] }) => {
  const [subTab, setSubTab] = useState<'squad' | 'scouting' | 'report' | 'crm' | 'genius' | 'discovery'>('squad');
  const [discSport, setDiscSport] = useState('Cricket');
  const [discAge, setDiscAge] = useState('');
  const [discResults, setDiscResults] = useState<any>(null);
  const [discBusy, setDiscBusy] = useState(false);
  const [geniusFocus, setGeniusFocus] = useState('Powerplay Strike Rotation');
  const [geniusWeeks, setGeniusWeeks] = useState(4);
  const [geniusFeedback, setGeniusFeedback] = useState('');
  const [geniusPlan, setGeniusPlan] = useState<any>(null);
  const [geniusSelector, setGeniusSelector] = useState<any>(null);
  const [geniusBusy, setGeniusBusy] = useState(false);
  const [teams, setTeams] = useState<any[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [squadResult, setSquadResult] = useState<any | null>(null);

  const [scoutTeam, setScoutTeam] = useState('');
  const [scoutResult, setScoutResult] = useState<any | null>(null);

  const [reportAthleteId, setReportAthleteId] = useState('');
  const [coachNote, setCoachNote] = useState('');
  const [reportResult, setReportResult] = useState<any | null>(null);

  const [pipeline, setPipeline] = useState<any[]>([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api.get('/matches/teams').then((r) => {
      if (r.data?.success && Array.isArray(r.data.data)) {
        setTeams(r.data.data);
        if (r.data.data[0]?.id) setSelectedTeamId(r.data.data[0].id);
      }
    }).catch(() => {});
    loadPipeline();
  }, []);

  const loadPipeline = () => {
    api.get('/coach-os/trial-pipeline').then((r) => {
      if (r.data?.success) setPipeline(r.data.data || []);
    }).catch(() => {});
  };

  const runSquadSuggestion = async () => {
    if (!selectedTeamId) return;
    const t = teams.find((x) => x.id === selectedTeamId);
    const res = await api.get(`/coach-os/squad-suggestion?teamId=${encodeURIComponent(selectedTeamId)}&sport=${encodeURIComponent(t?.sport || 'Cricket')}`);
    if (res.data?.success) setSquadResult(res.data.data);
  };

  const runScouting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoutTeam.trim()) return;
    const res = await api.get(`/coach-os/scouting?teamName=${encodeURIComponent(scoutTeam.trim())}`);
    if (res.data?.success) setScoutResult(res.data.data);
  };

  const runParentReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = reportAthleteId || athleteLinks[0]?.athleteProfile?.id;
    if (!targetId) return;
    const res = await api.post('/coach-os/parent-report', { athleteProfileId: targetId, coachNote });
    if (res.data?.success) setReportResult(res.data.data);
  };

  const moveStage = async (id: string, stage: 'ENQUIRY' | 'TRIAL' | 'ADMISSION') => {
    const res = await api.patch(`/coach-os/trial-pipeline/${id}/stage`, { stage, sendReminder: true });
    if (res.data?.success) {
      setNotice(`Trial moved to ${stage} & reminder sent.`);
      loadPipeline();
      setTimeout(() => setNotice(''), 3500);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'squad', label: 'Squad Suggestion', Icon: Users },
          { id: 'scouting', label: 'Opposition Scouting', Icon: Search },
          { id: 'report', label: 'Parent Report (EN/TA)', Icon: FileText },
          { id: 'crm', label: `Trial Pipeline CRM (${pipeline.length})`, Icon: Bell },
          { id: 'genius', label: 'Coach Genius AI', Icon: Sparkles },
          { id: 'discovery', label: 'Talent Discovery', Icon: Search },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id as any)}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
              subTab === id ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
          {notice}
        </div>
      )}

      {subTab === 'squad' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            >
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.sport})</option>)}
            </select>
            <button type="button" onClick={runSquadSuggestion} className="px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 font-black">
              Suggest XI / Lineup
            </button>
          </div>
          {squadResult && (
            <div className="space-y-2">
              <div className="font-bold text-emerald-300">Suggested Starting Lineup ({squadResult.suggestedLineup.length}) — Coach Decides</div>
              {squadResult.suggestedLineup.map((p: any) => (
                <div key={p.memberId} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                  <span className="font-bold text-white">{p.playerName} ({p.role})</span>
                  <span className="text-slate-400">{p.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'scouting' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <form onSubmit={runScouting} className="flex gap-2">
            <input
              type="text"
              value={scoutTeam}
              onChange={(e) => setScoutTeam(e.target.value)}
              placeholder="Opponent team name..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-black">Scout</button>
          </form>
          {scoutResult && (
            <div className="space-y-2">
              <div className="font-bold text-white">{scoutResult.teamName}: {scoutResult.record.wins}W – {scoutResult.record.losses}L ({scoutResult.matchesAnalysed} matches)</div>
              {scoutResult.topThreatPlayers.map((tp: any) => (
                <div key={tp.name} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                  <span className="font-bold text-amber-300">{tp.name}</span>
                  <span className="text-slate-300">{tp.impactPoints} impact pts</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'report' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <form onSubmit={runParentReport} className="space-y-2">
            <select
              value={reportAthleteId}
              onChange={(e) => setReportAthleteId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            >
              <option value="">Select linked athlete...</option>
              {athleteLinks.map((l: any) => (
                <option key={l.id} value={l.athleteProfile?.id}>{l.athleteProfile?.displayName}</option>
              ))}
            </select>
            <input
              type="text"
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              placeholder="Coach note for parents..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 font-black">
              Generate EN/TA Parent Report
            </button>
          </form>
          {reportResult && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <pre className="whitespace-pre-wrap text-slate-200 font-sans">{reportResult.reportEn}</pre>
              <pre className="whitespace-pre-wrap text-emerald-300 font-sans">{reportResult.reportTa}</pre>
              <a
                href={reportResult.whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white font-black"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Share to Parent WhatsApp
              </a>
            </div>
          )}
        </div>
      )}

      {subTab === 'crm' && (
        <div className="space-y-2 text-xs">
          {pipeline.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">
              No trial pipeline enquiries yet.
            </div>
          ) : (
            pipeline.map((tr) => (
              <div key={tr.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <span>{tr.participantName}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 text-[10px] font-black">{tr.pipelineStage}</span>
                    {tr.isOverdueReminder && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> &gt;24h Reminder
                      </span>
                    )}
                  </div>
                  <div className="text-slate-400">{tr.sport} • {tr.preferredDate} • {tr.guardianPhone}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['ENQUIRY', 'TRIAL', 'ADMISSION'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => moveStage(tr.id, st)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${
                        tr.pipelineStage === st ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'genius' && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h4 className="font-black text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" /> AI Team Selector (with Reasons &amp; Override)
            </h4>
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.sport})</option>)}
              </select>
              <button
                type="button"
                disabled={geniusBusy || !selectedTeamId}
                onClick={async () => {
                  const t = teams.find((x) => x.id === selectedTeamId);
                  setGeniusBusy(true);
                  try {
                    const res = await api.post('/ai-studio/coach-genius/team-selector', { teamId: selectedTeamId, sport: t?.sport || 'Cricket' });
                    if (res.data?.success) setGeniusSelector(res.data.data);
                  } finally {
                    setGeniusBusy(false);
                  }
                }}
                className="min-h-[38px] px-4 rounded-xl bg-cyan-400 text-slate-950 font-black"
              >
                Run AI Selector
              </button>
            </div>
            {geniusSelector?.data && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] text-amber-300 font-bold">{geniusSelector.label} · Coach override enabled</p>
                {geniusSelector.data.suggestedLineup.map((p: any) => (
                  <div key={p.memberId} className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="font-bold text-white">{p.playerName}</span>{' '}
                    <span className="text-slate-400">— {p.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h4 className="font-black text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400" /> AI Training Planner (Approval-Gated)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={geniusFocus} onChange={(e) => setGeniusFocus(e.target.value)} placeholder="Focus area" className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
              <input type="number" min={1} max={12} value={geniusWeeks} onChange={(e) => setGeniusWeeks(Number(e.target.value))} className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
              <input value={geniusFeedback} onChange={(e) => setGeniusFeedback(e.target.value)} placeholder="Coach feedback (optional)" className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={geniusBusy}
                onClick={async () => {
                  setGeniusBusy(true);
                  try {
                    const t = teams.find((x) => x.id === selectedTeamId);
                    const res = await api.post('/ai-studio/coach-genius/training-plan/propose', {
                      sport: t?.sport || 'Cricket',
                      focusArea: geniusFocus,
                      weeks: Number(geniusWeeks) || 4,
                      coachFeedback: geniusFeedback,
                    });
                    if (res.data?.success) setGeniusPlan(res.data.data);
                  } finally {
                    setGeniusBusy(false);
                  }
                }}
                className="min-h-[38px] px-4 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Propose Draft Plan
              </button>
              {geniusPlan?.data && (
                <button
                  type="button"
                  disabled={geniusBusy}
                  onClick={async () => {
                    setGeniusBusy(true);
                    try {
                      await api.post('/ai-studio/coach-genius/training-plan/approve', geniusPlan.data);
                      setNotice('Training plan approved and saved to your Training Plans!');
                    } finally {
                      setGeniusBusy(false);
                    }
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-black"
                >
                  Approve &amp; Save Plan
                </button>
              )}
            </div>
            {geniusPlan?.data && (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <p className="font-bold text-white">{geniusPlan.data.title}</p>
                <p className="text-[10px] text-amber-300 font-bold">{geniusPlan.label} · Approval required before athletes see it</p>
                {geniusPlan.data.drills.map((d: any) => (
                  <p key={d.week} className="text-slate-300">• {d.title}: {d.focus}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'discovery' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <div>
            <h4 className="font-black text-white">AI Talent Discovery (Opt-In Only · Zero Phone/Email Exposure)</h4>
            <p className="text-[11px] text-slate-400">Shows only opted-in public athletes (minors require guardian consent). Contact happens strictly via platform request.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input value={discSport} onChange={(e) => setDiscSport(e.target.value)} placeholder="Sport (e.g. Cricket)" className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
            <input value={discAge} onChange={(e) => setDiscAge(e.target.value)} placeholder="Age category (optional)" className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
            <button
              type="button"
              disabled={discBusy}
              onClick={async () => {
                setDiscBusy(true);
                try {
                  const res = await api.post('/ai-studio/talent-discovery/search', { sport: discSport, ageCategory: discAge || undefined });
                  if (res.data?.success) setDiscResults(res.data.data);
                } finally {
                  setDiscBusy(false);
                }
              }}
              className="min-h-[38px] px-4 rounded-xl bg-cyan-400 text-slate-950 font-black"
            >
              {discBusy ? 'Searching...' : 'Search Opted-In Talent'}
            </button>
          </div>
          {discResults?.data && (
            <div className="space-y-2 pt-1">
              <p className="text-[10px] text-amber-300 font-bold">{discResults.data.biasAudit}</p>
              {discResults.data.results.length === 0 ? (
                <p className="text-slate-400">No opted-in athletes match yet.</p>
              ) : (
                discResults.data.results.map((r: any) => (
                  <div key={r.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-white">{r.displayName} ({r.ageCategory} · {r.city})</p>
                      <p className="text-[10px] text-emerald-300">{r.matchReasons.join(' · ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.post(`/ai-studio/talent-discovery/${r.id}/contact-request`, { message: 'Interested in inviting for a trial session.' });
                        setNotice(`Platform contact request sent to ${r.displayName}.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                    >
                      Request Contact
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
