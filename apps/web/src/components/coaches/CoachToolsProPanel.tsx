import React, { useEffect, useState } from 'react';
import { Bell, FileText, MessageCircle, Search, ShieldAlert, Users } from 'lucide-react';
import { api } from '../../lib/api.js';

export const CoachToolsProPanel: React.FC<{ athleteLinks?: any[] }> = ({ athleteLinks = [] }) => {
  const [subTab, setSubTab] = useState<'squad' | 'scouting' | 'report' | 'crm'>('squad');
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
    </div>
  );
};
