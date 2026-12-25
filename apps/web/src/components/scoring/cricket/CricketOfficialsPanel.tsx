import React, { useState } from 'react';
import { Eye, Flag, RefreshCw, Zap } from 'lucide-react';

interface CricketOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'drs' | 'impact' | 'ops' | 'super_over';

export const CricketOfficialsPanel: React.FC<CricketOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('drs');
  const [drsTeam, setDrsTeam] = useState<string>(match.team1Name);
  const [drsOutcome, setDrsOutcome] = useState<'OVERTURNED' | 'UPHELD' | 'UMPIRE_CALL'>('UMPIRE_CALL');
  const [impIn, setImpIn] = useState('');
  const [impOut, setImpOut] = useState('');
  const [impWindow, setImpWindow] = useState<'INNINGS_START' | 'OVER_END' | 'WICKET_FALL' | 'RETIREMENT'>('OVER_END');
  const [soInnings, setSoInnings] = useState<1 | 2>(1);
  const [soRuns, setSoRuns] = useState(0);

  const state = match?.state || {};
  const drsLeft = state.drsReviewsLeft || { team1: 2, team2: 2 };
  const so = state.superOver || { active: false, inn1Runs: 0, inn1Wickets: 0, inn1Balls: 0, inn2Runs: 0, inn2Wickets: 0, inn2Balls: 0 };

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'drs', label: 'DRS', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'impact', label: 'Impact', icon: <RefreshCw className="w-3.5 h-3.5" /> },
    { id: 'ops', label: 'Penalty', icon: <Flag className="w-3.5 h-3.5" /> },
    { id: 'super_over', label: 'Super Over', icon: <Zap className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Pro Controls: DRS, Impact, Penalty &amp; Super Over
        </span>
        <div className="flex items-center gap-1.5">
          {state.freeHitActive && (
            <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-black text-[10px] animate-pulse">
              FREE HIT
            </span>
          )}
          {state.powerplayPhase && state.powerplayPhase !== 'NON_PP' && (
            <span className="px-2 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-black text-[10px]">
              {state.powerplayPhase} (Max {state.maxOutsideCircle} out)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 border ${
              tab === t.id ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'drs' && (
        <div className="space-y-2.5">
          <div className="text-[11px] text-slate-400">
            Reviews Left — {match.team1Name}: <strong className="text-emerald-300">{drsLeft.team1}</strong> • {match.team2Name}: <strong className="text-amber-300">{drsLeft.team2}</strong>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select value={drsTeam} onChange={(e) => setDrsTeam(e.target.value)} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
              <option value={match.team1Name}>{match.team1Name}</option>
              <option value={match.team2Name}>{match.team2Name}</option>
            </select>
            <select value={drsOutcome} onChange={(e) => setDrsOutcome(e.target.value as any)} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
              <option value="OVERTURNED">Overturned (Retain)</option>
              <option value="UMPIRE_CALL">Umpire&apos;s Call (Retain)</option>
              <option value="UPHELD">Upheld (Lose 1)</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'DRS_REVIEW',
                  teamName: drsTeam,
                  payload: { requestedByRole: 'CAPTAIN', outcome: drsOutcome, originalDecision: 'OUT' },
                  commentary: `DRS Review by ${drsTeam}: ${drsOutcome}.`,
                })
              }
              className="min-h-[38px] rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
            >
              Log Review
            </button>
          </div>
        </div>
      )}

      {tab === 'impact' && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="text" value={impIn} onChange={(e) => setImpIn(e.target.value)} placeholder="Impact Player IN..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white" />
            <input type="text" value={impOut} onChange={(e) => setImpOut(e.target.value)} placeholder="Replaced Player OUT..." className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white" />
            <select value={impWindow} onChange={(e) => setImpWindow(e.target.value as any)} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
              <option value="INNINGS_START">Innings Start</option>
              <option value="OVER_END">End of Over</option>
              <option value="WICKET_FALL">Fall of Wicket</option>
              <option value="RETIREMENT">Retirement</option>
            </select>
          </div>
          <button
            type="button"
            disabled={busy || isFinalized || !impIn.trim()}
            onClick={() => {
              onSendEvent({
                eventType: 'IMPACT_INTRODUCE',
                teamName: drsTeam,
                actorName: impIn.trim(),
                secondaryActorName: impOut.trim() || undefined,
                payload: { window: impWindow },
                commentary: `Impact Player: ${impIn.trim()} replaces ${impOut.trim() || 'player'} (${impWindow}).`,
              });
              setImpIn('');
              setImpOut('');
            }}
            className="w-full min-h-[38px] rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
          >
            Introduce Impact Player
          </button>
        </div>
      )}

      {tab === 'ops' && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => onSendEvent({ eventType: 'PENALTY_RUNS', payload: { runs: 5, reason: 'Helmet/Fielding Penalty' }, commentary: '5 Penalty Runs awarded to batting side.' })}
            className="min-h-[38px] rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-black disabled:opacity-40"
          >
            +5 Penalty Runs
          </button>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => onSendEvent({ eventType: 'DEAD_BALL', commentary: 'Dead ball signalled — no runs, no ball.' })}
            className="min-h-[38px] rounded-xl bg-slate-800 border border-slate-600 text-slate-200 font-bold disabled:opacity-40"
          >
            Dead Ball
          </button>
        </div>
      )}

      {tab === 'super_over' && (
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-black">
            <span>SO1: {so.inn1Runs}/{so.inn1Wickets} ({so.inn1Balls}b)</span>
            <span>SO2: {so.inn2Runs}/{so.inn2Wickets} ({so.inn2Balls}b)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={soInnings} onChange={(e) => setSoInnings(Number(e.target.value) as 1 | 2)} className="min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
              <option value={1}>SO Innings 1</option>
              <option value={2}>SO Innings 2</option>
            </select>
            <input type="number" min={0} max={7} value={soRuns} onChange={(e) => setSoRuns(Number(e.target.value))} className="w-20 min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold" />
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'SUPER_OVER_BALL', teamName: drsTeam, payload: { soInnings, runs: soRuns }, commentary: `Super Over Inn ${soInnings}: ${soRuns} run(s).` })}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
            >
              Add SO Ball
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'SUPER_OVER_BALL', teamName: drsTeam, payload: { soInnings, runs: 0, isWicket: true }, commentary: `Super Over Inn ${soInnings}: WICKET!` })}
              className="min-h-[36px] px-3 rounded-xl bg-rose-600 text-white font-black disabled:opacity-40"
            >
              SO Wicket
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
