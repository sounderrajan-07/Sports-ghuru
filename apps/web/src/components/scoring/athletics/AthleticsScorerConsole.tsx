import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { api } from '../../../lib/api.js';

interface AthleticsScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const AthleticsScorerConsole: React.FC<AthleticsScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [mode, setMode] = useState<'track' | 'field' | 'vertical'>('track');
  const [athlete, setAthlete] = useState('');
  const [club, setClub] = useState(match.team1Name);
  const [timeSec, setTimeSec] = useState('10.50');
  const [windMs, setWindMs] = useState('0.8');
  const [isHandTime, setIsHandTime] = useState(false);
  const [rxSec, setRxSec] = useState('0.145');
  const [fieldMark, setFieldMark] = useState('7.45');
  const [fieldCode, setFieldCode] = useState<'MARK' | 'X' | '-'>('MARK');
  const [barHeight, setBarHeight] = useState('1.95');
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];
  const actorName = athlete.trim() || match.team1Name;

  const handleReportIssue = async () => {
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Athletics officials console issue (${state.presetKey || 'WA_SENIOR'}).`,
      });
      setIssueMsg('Support ticket sent with meet snapshot.');
    } catch {
      setIssueMsg('Could not reach support — retry when online.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <ServerClockBanner matchId={match.id} sport="Athletics" readOnly={isFinalized} />

      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(['track', 'field', 'vertical'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`min-h-[38px] px-3 rounded-xl font-black uppercase border ${
                  mode === m ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Athletics rules help" onClick={() => setShowHelp((s) => !s)} className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center">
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
              <strong className="text-cyan-300">World Athletics Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300">
                Wind limit +2.0 m/s for records/PB (wind-assisted flagged &quot;w&quot;). False start = DQ (Combined events: 1st = field warning). Horizontal jumps: 3+3 trials, top-8 cut, 2nd-best tie-break. Vertical: O/X/-, 3 consecutive fails out, countback by attempts then failures.
              </p>
            ) : (
              <p className="text-slate-300">
                சாதனைக்கு காற்று வரம்பு +2.0 m/s. தவறான தொடக்கம் = DQ. நீளம் தாண்டுதல் 3+3 முயற்சி (முதல் 8 பேர்). உயரம் தாண்டுதல் O/X/-, தொடர்ந்து 3 தவறுகள் வெளியேற்றம்.
              </p>
            )}
          </div>
        )}

        {/* Athlete / Club Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" value={athlete} onChange={(e) => setAthlete(e.target.value)} placeholder="Athlete name..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold" />
          <input type="text" value={club} onChange={(e) => setClub(e.target.value)} placeholder="Club / School..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white" />
        </div>
        {players.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {players.map((p, idx) => (
              <button key={`${p.playerName}-${idx}`} type="button" onClick={() => setAthlete(p.playerName)} className={`min-h-[32px] px-2.5 rounded-lg border font-bold ${athlete === p.playerName ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-800'}`}>
                {p.playerName}
              </button>
            ))}
          </div>
        )}

        {mode === 'track' && (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold">Time (s)</span>
                <input type="number" step="0.01" value={timeSec} onChange={(e) => setTimeSec(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold">Wind (m/s)</span>
                <input type="number" step="0.1" value={windMs} onChange={(e) => setWindMs(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold">Reaction (s)</span>
                <input type="number" step="0.001" value={rxSec} onChange={(e) => setRxSec(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-slate-300 font-bold">
              <input type="checkbox" checked={isHandTime} onChange={(e) => setIsHandTime(e.target.checked)} />
              Hand Time (&quot;h&quot;)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'TRACK_RESULT',
                    teamName: club,
                    actorName: actorName,
                    payload: { timeSeconds: Number(timeSec), windMs: Number(windMs), isHandTime, reactionSeconds: Number(rxSec), status: 'OK' },
                    commentary: `${actorName}: ${timeSec}s${Number(windMs) > 2 ? 'w' : ''}`,
                  })
                }
                className="min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
              >
                Save Result
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'FALSE_START', teamName: club, actorName, payload: { reactionSeconds: Number(rxSec) }, commentary: `False Start: ${actorName}` })} className="min-h-[40px] rounded-xl bg-rose-600 text-white font-black disabled:opacity-40">
                False Start
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DNF', teamName: club, actorName, payload: { reason: 'DNF' }, commentary: `DNF: ${actorName}` })} className="min-h-[40px] rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
                DNF
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DNS', teamName: club, actorName, payload: { reason: 'DNS' }, commentary: `DNS: ${actorName}` })} className="min-h-[40px] rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
                DNS
              </button>
            </div>
          </div>
        )}

        {mode === 'field' && (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="0.01" value={fieldMark} onChange={(e) => setFieldMark(e.target.value)} placeholder="Mark (m)" className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
              <input type="number" step="0.1" value={windMs} onChange={(e) => setWindMs(e.target.value)} placeholder="Wind m/s" className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
              <select value={fieldCode} onChange={(e) => setFieldCode(e.target.value as 'MARK' | 'X' | '-')} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold">
                <option value="MARK">Valid Mark</option>
                <option value="X">Foul (X)</option>
                <option value="-">Pass (-)</option>
              </select>
            </div>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'FIELD_TRIAL',
                  teamName: club,
                  actorName,
                  payload: { code: fieldCode, mark: fieldCode === 'MARK' ? Number(fieldMark) : null, windMs: Number(windMs), madeFinalCut: true },
                  commentary: `${actorName} trial: ${fieldCode === 'MARK' ? `${fieldMark}m` : fieldCode}`,
                })
              }
              className="w-full min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
            >
              Record Field Trial
            </button>
          </div>
        )}

        {mode === 'vertical' && (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <input type="number" step="0.01" value={barHeight} onChange={(e) => setBarHeight(e.target.value)} placeholder="Bar Height (m)" className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold" />
            <div className="grid grid-cols-3 gap-2">
              {(['O', 'X', '-'] as const).map((mk) => (
                <button
                  key={mk}
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'VERTICAL_ATTEMPT',
                      teamName: club,
                      actorName,
                      payload: { height: Number(barHeight), mark: mk },
                      commentary: `${actorName} at ${barHeight}m: ${mk}`,
                    })
                  }
                  className={`min-h-[42px] rounded-xl font-black text-base ${
                    mk === 'O' ? 'bg-emerald-500 text-slate-950' : mk === 'X' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-300'
                  } disabled:opacity-40`}
                >
                  {mk}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
