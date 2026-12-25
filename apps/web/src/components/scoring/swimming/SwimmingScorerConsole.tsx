import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { api } from '../../../lib/api.js';

interface SwimmingScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

const DQ_CODES = [
  'FALSE_START',
  '15M_UNDERWATER',
  'BREAST_ONE_HAND_TOUCH',
  'FLY_ALTERNATING_KICK',
  'BACK_ROTATION_PAST_VERTICAL',
  'IM_WRONG_ORDER',
  'RELAY_EARLY_TAKEOFF',
  'LANE_ROPE_PULL',
];

export const SwimmingScorerConsole: React.FC<SwimmingScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [swimmer, setSwimmer] = useState('');
  const [club, setClub] = useState(match.team1Name);
  const [heatNo, setHeatNo] = useState('1');
  const [lane, setLane] = useState('4');
  const [timeSec, setTimeSec] = useState('52.40');
  const [timingType, setTimingType] = useState<'AUTO' | 'SEMI_AUTO' | 'MANUAL'>('AUTO');
  const [dqCode, setDqCode] = useState('15M_UNDERWATER');
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];
  const actorName = swimmer.trim() || match.team1Name;

  const handleReportIssue = async () => {
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Swimming officials console issue (${state.course || 'LC_50M'}).`,
      });
      setIssueMsg('Support ticket sent with meet snapshot.');
    } catch {
      setIssueMsg('Could not reach support — retry when online.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <ServerClockBanner matchId={match.id} sport="Swimming" readOnly={isFinalized} />

      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-black">
            {state.course || 'LC_50M'} • {state.lanes || 8} Lanes
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Swimming rules help" onClick={() => setShowHelp((s) => !s)} className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => void handleReportIssue()} className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1">
              <LifeBuoy className="w-3.5 h-3.5" /> Help
            </button>
          </div>
        </div>

        {issueMsg && <div className="font-bold text-amber-300">{issueMsg}</div>}
        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">World Aquatics Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300">One-start rule (false start = DQ). 15m underwater limit. Breaststroke/Fly: two-hand simultaneous touch. LC 50m and SC 25m records strictly separate. Fastest seeded in centre lanes (4,5,3,6,2,7,1,8).</p>
            ) : (
              <p className="text-slate-300">ஒரு தொடக்க விதி (தவறான தொடக்கம் = DQ). 15மீ நீருக்கடியில் வரம்பு. 50மீ (LC) மற்றும் 25மீ (SC) சாதனைகள் தனித்தனியாக பராமரிக்கப்படும்.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" value={swimmer} onChange={(e) => setSwimmer(e.target.value)} placeholder="Swimmer name..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold" />
          <input type="text" value={club} onChange={(e) => setClub(e.target.value)} placeholder="Club / School..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white" />
        </div>
        {players.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {players.map((p, idx) => (
              <button key={`${p.playerName}-${idx}`} type="button" onClick={() => setSwimmer(p.playerName)} className={`min-h-[32px] px-2.5 rounded-lg border font-bold ${swimmer === p.playerName ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-800'}`}>
                {p.playerName}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="space-y-1">
            <span className="text-slate-400 text-[10px] uppercase font-bold">Heat</span>
            <input type="number" min={1} value={heatNo} onChange={(e) => setHeatNo(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 text-[10px] uppercase font-bold">Lane</span>
            <input type="number" min={1} max={10} value={lane} onChange={(e) => setLane(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 text-[10px] uppercase font-bold">Time (s)</span>
            <input type="number" step="0.01" value={timeSec} onChange={(e) => setTimeSec(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 text-[10px] uppercase font-bold">Timing</span>
            <select value={timingType} onChange={(e) => setTimingType(e.target.value as any)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold">
              <option value="AUTO">AUTO</option>
              <option value="SEMI_AUTO">SEMI</option>
              <option value="MANUAL">MANUAL</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: 'SWIM_RESULT',
                teamName: club,
                actorName,
                payload: { heatNo: Number(heatNo), lane: Number(lane), timeSeconds: Number(timeSec), timingType, status: 'OK' },
                commentary: `${actorName}: ${timeSec}s (${timingType})`,
              })
            }
            className="min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
          >
            Save Swim
          </button>
          <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'FALSE_START', teamName: club, actorName, payload: { heatNo: Number(heatNo), lane: Number(lane) }, commentary: `False Start DQ: ${actorName}` })} className="min-h-[40px] rounded-xl bg-rose-600 text-white font-black disabled:opacity-40">
            False Start
          </button>
          <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DNS', teamName: club, actorName, payload: { heatNo: Number(heatNo), lane: Number(lane) }, commentary: `DNS: ${actorName}` })} className="min-h-[40px] rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
            DNS
          </button>
          <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DNF', teamName: club, actorName, payload: { heatNo: Number(heatNo), lane: Number(lane) }, commentary: `DNF: ${actorName}` })} className="min-h-[40px] rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
            DNF
          </button>
        </div>

        <div className="flex gap-2 pt-2 border-t border-slate-800">
          <select value={dqCode} onChange={(e) => setDqCode(e.target.value)} className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
            {DQ_CODES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </select>
          <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DQ', teamName: club, actorName, payload: { heatNo: Number(heatNo), lane: Number(lane), dqCode }, commentary: `DQ (${dqCode}): ${actorName}` })} className="min-h-[38px] px-4 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black disabled:opacity-40">
            Issue DQ
          </button>
        </div>
      </div>
    </div>
  );
};
