import React, { useState } from 'react';
import { Ban, Clock, RefreshCw, ShieldAlert, Zap } from 'lucide-react';

interface TableTennisOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  actor: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'ops' | 'expedite' | 'cards' | 'end';

export const TableTennisOfficialsPanel: React.FC<TableTennisOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  actor,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('ops');
  const [elapsedMinutes, setElapsedMinutes] = useState(10);
  const [returnCount, setReturnCount] = useState(0);
  const [cardReason, setCardReason] = useState('Delay / Illegal advice');

  const state = match?.state || {};
  const games: any[] = Array.isArray(state.games) ? state.games : [];
  const curGame = games[games.length - 1] || { gameNumber: 1, team1Points: 0, team2Points: 0 };
  const totalPts = (curGame.team1Points || 0) + (curGame.team2Points || 0);
  const toLeft = state.timeoutsLeft || { team1: 1, team2: 1 };
  const cards: any[] = Array.isArray(state.cards) ? state.cards : [];

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'ops', label: 'TO / Let', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'expedite', label: 'Expedite', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'cards', label: 'Cards', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'end', label: 'End', icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Umpire Controls: Time-Out, Expedite &amp; Cards
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[10px]">
          {state.presetKey || 'ITTF_BO5'} • Best of {state.bestOfGames || 5}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 border ${
              tab === t.id
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                : 'bg-slate-950 text-slate-300 border-slate-800'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'ops' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {[
              { name: match.team1Name, rem: toLeft.team1 },
              { name: match.team2Name, rem: toLeft.team2 },
            ].map(({ name, rem }) => (
              <div key={name} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-black text-white truncate">{name}</div>
                  <div className="text-[10px] text-slate-400">TO Left: <strong className={rem > 0 ? 'text-emerald-400' : 'text-rose-400'}>{rem}</strong></div>
                </div>
                <button
                  type="button"
                  disabled={busy || isFinalized || rem <= 0}
                  onClick={() => onSendEvent({ eventType: 'TIMEOUT', teamName: name, actorName: name, commentary: `60s Time-Out ("T") called by ${name}.` })}
                  className="min-h-[34px] px-2.5 rounded-lg bg-amber-500 text-slate-950 font-black shrink-0 disabled:opacity-40"
                >
                  60s TO
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'LET', commentary: 'LET called — serve replayed.' })}
              className="min-h-[36px] px-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-black disabled:opacity-40"
            >
              Let (Replay) • {state.letsCount || 0}
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'CHANGE_ENDS_CONFIRMED', commentary: 'Players changed ends.' })}
              className="min-h-[36px] px-3 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-bold disabled:opacity-40"
            >
              Ends Changed
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'SERVICE_ERROR_CORRECTION', teamName: selectedTeamName, payload: { offsetDelta: 1 }, commentary: 'Service order corrected — score stands.' })}
              className="min-h-[36px] px-3 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Fix Service Order
            </button>
          </div>
        </div>
      )}

      {tab === 'expedite' && (
        <div className="space-y-2.5">
          {!state.expediteActive ? (
            <>
              <div className="text-[11px] text-slate-400">
                Game points: <strong className={totalPts >= 18 ? 'text-rose-400' : 'text-emerald-400'}>{totalPts}/18</strong>. Introduce at 10:00 if &lt;18 pts (or mutual request).
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={elapsedMinutes}
                  onChange={(e) => setElapsedMinutes(Number(e.target.value))}
                  className="w-20 min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold"
                  aria-label="Elapsed minutes"
                />
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'EXPEDITE_INTRODUCE',
                      payload: { elapsedMinutes },
                      commentary: `Expedite system introduced (${elapsedMinutes}m, ${totalPts} pts).`,
                    })
                  }
                  className="min-h-[36px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Introduce Expedite
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'EXPEDITE_INTRODUCE',
                      payload: { mutualRequest: true },
                      commentary: 'Expedite introduced by mutual agreement.',
                    })
                  }
                  className="min-h-[36px] px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold disabled:opacity-40"
                >
                  Mutual Request
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 font-black">
                EXPEDITE ACTIVE — Service alternates every 1 pt • 13 returns = receiver wins pt!
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReturnCount((c) => Math.min(13, c + 1))}
                  className="min-h-[38px] px-4 rounded-xl bg-slate-800 border border-slate-600 text-white font-black tabular-nums"
                >
                  Return #{returnCount}/13
                </button>
                <button
                  type="button"
                  onClick={() => setReturnCount(0)}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold"
                >
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() => {
                    onSendEvent({
                      eventType: 'EXPEDITE_13_RETURNS',
                      commentary: '13 good returns in expedite — point to receiver!',
                    });
                    setReturnCount(0);
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Confirm 13 Returns → Receiver Pt
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'cards' && (
        <div className="space-y-2.5">
          <div className="text-[11px] text-slate-400">
            Ladder: 1st Yellow → 2nd YR (+1 pt) → 3rd YR (+2 pts) → 4th Red (DQ)
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              placeholder="Card reason..."
              className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            />
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'CARD',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  payload: { reason: cardReason.trim() || 'Misconduct' },
                  commentary: `Card issued to ${actor || selectedTeamName} (${cardReason}).`,
                })
              }
              className="min-h-[38px] px-4 rounded-xl bg-rose-600 text-white font-black disabled:opacity-40"
            >
              Issue Card
            </button>
          </div>
          {cards.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {cards.slice(-3).reverse().map((c, i) => (
                <div key={i}>
                  <strong>{c.card}</strong> • {c.playerName} ({c.reason}) — G{c.gameNumber}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'end' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['RETIREMENT', 'WALKOVER', 'DEFAULT', 'DISQUALIFICATION'] as const).map((endType) => (
            <button
              key={endType}
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: endType,
                  teamName: selectedTeamName,
                  actorName: selectedTeamName,
                  commentary: `${selectedTeamName} conceded match (${endType}).`,
                })
              }
              className="min-h-[38px] px-2 rounded-xl bg-slate-950 border border-rose-500/40 text-rose-300 font-black text-[10px] disabled:opacity-40"
            >
              {endType}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
