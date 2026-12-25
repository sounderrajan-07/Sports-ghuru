import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { TableTennisOfficialsPanel } from './TableTennisOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface TableTennisScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

const REASON_CHIPS = [
  { id: '', label: 'None' },
  { id: 'FOREHAND_WINNER', label: 'FH Win' },
  { id: 'BACKHAND_WINNER', label: 'BH Win' },
  { id: 'EDGE_BALL', label: 'Edge' },
  { id: 'NET_CORD', label: 'Net Cord' },
  { id: 'OPPONENT_ERROR_OUT', label: 'Opp Out' },
  { id: 'OPPONENT_ERROR_NET', label: 'Opp Net' },
];

export const TableTennisScorerConsole: React.FC<TableTennisScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [actor, setActor] = useState('');
  const [reason, setReason] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string>(match.team1Name);
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueBusy, setIssueBusy] = useState(false);
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};
  const games: any[] = Array.isArray(state.games) ? state.games : [];
  const curGame = games[games.length - 1] || { gameNumber: 1, team1Points: 0, team2Points: 0 };
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];

  const handleReportIssue = async () => {
    setIssueBusy(true);
    setIssueMsg('');
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Table Tennis help requested at G${curGame.gameNumber} (${curGame.team1Points}-${curGame.team2Points}).`,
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
      <ServerClockBanner matchId={match.id} sport="Table Tennis" readOnly={isFinalized} />

      {/* Live Status Banners */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {state.expediteActive && (
          <span className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black uppercase">
            Expedite Active (1-Pt Serve • 13-Return Rule)
          </span>
        )}
        {state.matchPointTeam && (
          <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-black uppercase animate-pulse">
            Match Point — {state.matchPointTeam}
          </span>
        )}
        {!state.matchPointTeam && state.gamePointTeam && (
          <span className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black uppercase">
            Game Point — {state.gamePointTeam}
          </span>
        )}
        {state.towelBreakPrompt && (
          <span className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-black">
            Towel Break (every 6 pts)
          </span>
        )}
        {state.changeEndsPrompt && (
          <span className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-black">
            {state.changeEndsPrompt}
          </span>
        )}
      </div>

      {/* Live Table Info & Controls */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-black">
              Game {curGame.gameNumber} • {curGame.team1Points}-{curGame.team2Points}
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 font-bold">
              Games: {state.team1GamesWon ?? 0}-{state.team2GamesWon ?? 0}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Table Tennis rules help"
              onClick={() => setShowHelp((s) => !s)}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={issueBusy}
              onClick={() => void handleReportIssue()}
              className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <LifeBuoy className="w-3.5 h-3.5" /> Help
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'NEXT_GAME', commentary: 'Started next Table Tennis game.' })}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
            >
              Start Next Game
            </button>
          </div>
        </div>

        {issueMsg && <div className="text-[11px] font-bold text-amber-300">{issueMsg}</div>}

        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">ITTF Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300 leading-relaxed">
                Games to 11, win by 2 (no cap). Serve 2 pts each (1 pt from 10-all or Expedite). Deciding game changes ends at 5. Towel break every 6 pts. 1 time-out (60s) per side per match. Expedite at 10m if &lt;18 pts (13 good returns = receiver pt).
              </p>
            ) : (
              <p className="text-slate-300 leading-relaxed">
                11 புள்ளி கேம் (2 புள்ளி வித்தியாசம், வரம்பு இல்லை). 2 சர்வீஸ் முறை (10-10க்குப் பின் 1 சர்வீஸ்). கடைசி கேமில் 5ல் பக்கம் மாற்றம். 6 புள்ளிக்கு டவல் இடைவேளை. 1 டைம்-அவுட் (60வி) மட்டுமே.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
          <div>
            <div className="text-[10px] font-bold uppercase text-amber-300">● Server</div>
            <div className="font-black text-white text-sm truncate">{state.currentServer || match.team1Name}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-cyan-300">Receiver</div>
            <div className="font-black text-white text-sm truncate">{state.currentReceiver || match.team2Name}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REASON_CHIPS.map((t) => (
            <button
              key={t.id || 'none'}
              type="button"
              onClick={() => setReason(t.id)}
              className={`min-h-[32px] px-2.5 rounded-lg border font-bold text-[11px] ${
                reason === t.id ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {players.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {players.map((p, idx) => (
              <button
                key={`${p.playerName}-${idx}`}
                type="button"
                onClick={() => setActor(actor === p.playerName ? '' : p.playerName)}
                className={`min-h-[36px] px-3 py-1 rounded-xl font-bold border ${
                  actor === p.playerName ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {p.playerName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Big One-Thumb Left/Right Point Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { side: match.team1Name, pts: curGame.team1Points ?? 0 },
          { side: match.team2Name, pts: curGame.team2Points ?? 0 },
        ].map(({ side, pts }) => (
          <div
            key={side}
            onClick={() => setSelectedTeam(side)}
            className={`bg-brand-card border rounded-2xl p-4 space-y-2.5 cursor-pointer ${
              selectedTeam === side ? 'border-emerald-500/60' : 'border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-white truncate">{side}</span>
              <span className="text-lg font-black text-emerald-400 tabular-nums">{pts}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'POINT',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    payload: reason ? { reason } : {},
                    commentary: `Point for ${side}${reason ? ` — ${reason.replace(/_/g, ' ')}` : ''}`,
                  })
                }
                className="touch-target py-4 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 POINT
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'ACE',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    payload: { reason: 'ACE' },
                    commentary: `Service Ace by ${actor || side}!`,
                  })
                }
                className="touch-target py-4 bg-blue-600 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ ACE
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'FAULT',
                    teamName: side,
                    actorName: actor || side,
                    value: 0,
                    payload: { reason: reason || 'SERVICE_FAULT_HIDDEN' },
                    commentary: `Fault against ${actor || side}`,
                  })
                }
                className="col-span-2 touch-target py-2.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Fault (+1 Pt Opponent)
              </button>
            </div>
          </div>
        ))}
      </div>

      <TableTennisOfficialsPanel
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
