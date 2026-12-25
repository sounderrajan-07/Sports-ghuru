import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { HockeyOfficialsPanel } from './HockeyOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface HockeyScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const HockeyScorerConsole: React.FC<HockeyScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [actor, setActor] = useState('');
  const [assist, setAssist] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string>(match.team1Name);
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueBusy, setIssueBusy] = useState(false);
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];

  const handleReportIssue = async () => {
    setIssueBusy(true);
    setIssueMsg('');
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Hockey help requested at Q${state.currentPeriod || 1} (${t1.goals ?? 0}-${t2.goals ?? 0}).`,
      });
      setIssueMsg('Support ticket sent with live match snapshot.');
    } catch {
      setIssueMsg('Could not reach support — retry when online.');
    } finally {
      setIssueBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <ServerClockBanner matchId={match.id} sport="Hockey" readOnly={isFinalized} />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {state.prolongedTime && (
          <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-black uppercase animate-pulse">
            Prolonged Time — Active {state.psActive ? 'Penalty Stroke' : 'Penalty Corner'}
          </span>
        )}
        <span className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 font-bold">
          Q{state.currentPeriod || 1}/{state.periodsCount || 4}
        </span>
        <span className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-emerald-300 font-bold">
          On Field: {t1.activeCount ?? 11} vs {t2.activeCount ?? 11}
        </span>
      </div>

      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-black">
              {match.team1Name}: {t1.goals ?? 0} (PC {t1.pcConverted ?? 0}/{t1.pcAwarded ?? 0})
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 font-black">
              {match.team2Name}: {t2.goals ?? 0} (PC {t2.pcConverted ?? 0}/{t2.pcAwarded ?? 0})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Hockey rules help" onClick={() => setShowHelp((s) => !s)} className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button type="button" disabled={issueBusy} onClick={() => void handleReportIssue()} className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1 disabled:opacity-40">
              <LifeBuoy className="w-3.5 h-3.5" /> Help
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'END_PERIOD', commentary: `Ended period Q${state.currentPeriod || 1}.` })} className="min-h-[38px] px-3 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40">
              Next Quarter
            </button>
          </div>
        </div>

        {issueMsg && <div className="text-[11px] font-bold text-amber-300">{issueMsg}</div>}

        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">FIH Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300 leading-relaxed">
                4×15m quarters (2m Q1/Q3, 10m HT). Goals must come from inside the shooting circle. Quarter prolongs during active PC/PS. Green = 2m suspension, Yellow = ≥5m, Red = rest of match (no replacement). No subs during PC setup except injury/GK. Shoot-out: 8s, Bo5, never added to match goals.
              </p>
            ) : (
              <p className="text-slate-300 leading-relaxed">
                4×15 நிமிட ஆட்டம். ஷூட்டிங் வட்டத்திலிருந்து அடிக்கும் கோல் மட்டுமே செல்லும். PC/PS முடிந்த பிறகே கால்பகுதி முடியும். பச்சை அட்டை = 2நி, மஞ்சள் = ≥5நி, சிவப்பு = போட்டி முழுவதும் வெளியேற்றம். ஷூட்-அவுட் 8 விநாடி, தனிப்பட்ட கணக்கு.
              </p>
            )}
          </div>
        )}

        {players.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-black uppercase text-slate-400">Scorer / Card Player</div>
            <div className="flex flex-wrap gap-1.5">
              {players.map((p, idx) => (
                <button key={`${p.playerName}-${idx}`} type="button" onClick={() => setActor(actor === p.playerName ? '' : p.playerName)} className={`min-h-[34px] px-2.5 rounded-xl font-bold border ${actor === p.playerName ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'}`}>
                  {p.playerName}
                </button>
              ))}
            </div>
            <input type="text" value={assist} onChange={(e) => setAssist(e.target.value)} placeholder="Optional assist player name..." className="w-full min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white" />
          </div>
        )}
      </div>

      {/* Team Scoring Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { side: match.team1Name, goals: t1.goals ?? 0 },
          { side: match.team2Name, goals: t2.goals ?? 0 },
        ].map(({ side, goals }) => (
          <div key={side} onClick={() => setSelectedTeam(side)} className={`bg-brand-card border rounded-2xl p-4 space-y-2.5 cursor-pointer ${selectedTeam === side ? 'border-emerald-500/60' : 'border-slate-800'}`}>
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-white truncate">{side}</span>
              <span className="text-lg font-black text-emerald-400 tabular-nums">{goals}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => {
                  onSendEvent({
                    eventType: 'FIELD_GOAL',
                    teamName: side,
                    actorName: actor || side,
                    secondaryActorName: assist.trim() || undefined,
                    commentary: `FIELD GOAL by ${actor || side} (${side})!`,
                  });
                  setAssist('');
                }}
                className="touch-target py-3.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 FIELD GOAL
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'PC_AWARDED', teamName: side, commentary: `Penalty Corner awarded to ${side}.` })}
                className="touch-target py-3.5 bg-amber-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                🚩 Penalty Corner
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'OWN_GOAL', teamName: side, actorName: actor || side, commentary: `Own goal conceded by ${side}.` })}
                className="col-span-2 touch-target py-2 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Own Goal (Credits Opponent)
              </button>
            </div>
          </div>
        ))}
      </div>

      <HockeyOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        selectedTeamName={selectedTeam}
        actor={actor}
        onSendEvent={onSendEvent}
      />
    </div>
  );
};
