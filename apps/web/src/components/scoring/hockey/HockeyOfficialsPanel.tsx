import React, { useState } from 'react';
import { Eye, Flag, ShieldAlert, Target } from 'lucide-react';

interface HockeyOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  actor: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'pc_ps' | 'cards' | 'referral' | 'shootout';

export const HockeyOfficialsPanel: React.FC<HockeyOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  actor,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('pc_ps');
  const [cardType, setCardType] = useState<'GREEN' | 'YELLOW' | 'RED'>('GREEN');
  const [yellowMins, setYellowMins] = useState(5);
  const [cardReason, setCardReason] = useState('Obstruction / Foot');
  const [refOutcome, setRefOutcome] = useState<'SUCCESSFUL' | 'UNSUCCESSFUL'>('SUCCESSFUL');
  const [refDecision, setRefDecision] = useState('GOAL_CHECK');

  const state = match?.state || {};
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const suspendedAll = [...(t1.suspended || []).map((n: string) => ({ name: n, team: match.team1Name })), ...(t2.suspended || []).map((n: string) => ({ name: n, team: match.team2Name }))];
  const so = state.shootout || { t1Score: 0, t2Score: 0, t1Taken: 0, t2Taken: 0 };

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'pc_ps', label: 'PC / PS', icon: <Flag className="w-3.5 h-3.5" /> },
    { id: 'cards', label: 'Cards', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'referral', label: 'Referral', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'shootout', label: 'Shoot-Out', icon: <Target className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Officials: PC/PS, Cards, Referral &amp; Shoot-Out
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[10px]">
          {state.presetKey || 'FIH_4X15'} • Q{state.currentPeriod || 1}
        </span>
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

      {tab === 'pc_ps' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PC_AWARDED', teamName: selectedTeamName, commentary: `Penalty Corner awarded to ${selectedTeamName}.` })} className="min-h-[38px] px-2 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40">
              PC Awarded
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PC_GOAL', teamName: selectedTeamName, actorName: actor || selectedTeamName, commentary: `PC GOAL by ${actor || selectedTeamName}!` })} className="min-h-[38px] px-2 rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40">
              PC Goal
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PC_SAVED', teamName: selectedTeamName, actorName: actor || 'GK', commentary: `PC saved by ${actor || 'GK'}!` })} className="min-h-[38px] px-2 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-40">
              PC Saved
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PC_MISSED', teamName: selectedTeamName, commentary: 'PC missed / cleared.' })} className="min-h-[38px] px-2 rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
              PC Missed
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PS_AWARDED', teamName: selectedTeamName, commentary: `Penalty Stroke awarded to ${selectedTeamName}.` })} className="min-h-[36px] px-2 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-black disabled:opacity-40">
              Stroke Awarded
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PENALTY_STROKE_GOAL', teamName: selectedTeamName, actorName: actor || selectedTeamName, commentary: `PENALTY STROKE GOAL by ${actor || selectedTeamName}!` })} className="min-h-[36px] px-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black disabled:opacity-40">
              Stroke Goal
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'PS_SAVED', teamName: selectedTeamName, actorName: actor || 'GK', commentary: `Stroke saved by ${actor || 'GK'}!` })} className="min-h-[36px] px-2 rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40">
              Stroke Saved
            </button>
          </div>
        </div>
      )}

      {tab === 'cards' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { c: 'GREEN', label: 'Green (2m)' },
              { c: 'YELLOW', label: 'Yellow (≥5m)' },
              { c: 'RED', label: 'Red (DQ)' },
            ] as const).map(({ c, label }) => (
              <button
                key={c}
                type="button"
                onClick={() => setCardType(c)}
                className={`min-h-[38px] rounded-xl border font-black text-[11px] ${
                  cardType === c
                    ? c === 'GREEN' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : c === 'YELLOW' ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-rose-600 text-white border-rose-400'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {cardType === 'YELLOW' && (
              <input
                type="number"
                min={5}
                max={20}
                value={yellowMins}
                onChange={(e) => setYellowMins(Number(e.target.value))}
                className="w-20 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold"
                aria-label="Yellow card minutes"
              />
            )}
            <input
              type="text"
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              placeholder="Reason..."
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
                  payload: { cardType, durationMinutes: cardType === 'YELLOW' ? yellowMins : undefined, reason: cardReason },
                  commentary: `${cardType} card to ${actor || selectedTeamName}.`,
                })
              }
              className="min-h-[38px] px-4 rounded-xl bg-rose-600 text-white font-black disabled:opacity-40"
            >
              Issue
            </button>
          </div>
          {suspendedAll.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              <div className="text-[10px] font-black uppercase text-amber-300">Active Suspensions</div>
              {suspendedAll.map((s) => (
                <div key={`${s.team}-${s.name}`} className="flex items-center justify-between bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-1.5">
                  <span className="font-bold text-white">{s.name} ({s.team})</span>
                  <button
                    type="button"
                    disabled={busy || isFinalized}
                    onClick={() => onSendEvent({ eventType: 'RELEASE_SUSPENSION', teamName: s.team, actorName: s.name, commentary: `${s.name} released from suspension.` })}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px]"
                  >
                    Release
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'referral' && (
        <div className="space-y-2.5">
          <div className="text-[11px] text-slate-400">
            Referrals Left — {match.team1Name}: <strong className="text-emerald-300">{t1.referralsLeft ?? 1}</strong> • {match.team2Name}: <strong className="text-amber-300">{t2.referralsLeft ?? 1}</strong>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={refDecision} onChange={(e) => setRefDecision(e.target.value)} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="GOAL_CHECK">Goal Check</option>
              <option value="PC_CHECK">Penalty Corner</option>
              <option value="PS_CHECK">Penalty Stroke</option>
              <option value="CARD_CHECK">Card Upgrade</option>
            </select>
            <select value={refOutcome} onChange={(e) => setRefOutcome(e.target.value as 'SUCCESSFUL' | 'UNSUCCESSFUL')} className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="SUCCESSFUL">Successful (Retain)</option>
              <option value="UNSUCCESSFUL">Unsuccessful (-1)</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'REFERRAL',
                  teamName: selectedTeamName,
                  payload: { decision: refDecision, outcome: refOutcome },
                  commentary: `Referral (${refDecision}) by ${selectedTeamName}: ${refOutcome}.`,
                })
              }
              className="min-h-[38px] px-4 rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
            >
              Log Referral
            </button>
          </div>
        </div>
      )}

      {tab === 'shootout' && (
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-black">
            <span>{match.team1Name}: <strong className="text-emerald-400">{so.t1Score}</strong> ({so.t1Taken})</span>
            <span>{match.team2Name}: <strong className="text-amber-400">{so.t2Score}</strong> ({so.t2Taken})</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'SHOOTOUT_GOAL', teamName: selectedTeamName, actorName: actor || selectedTeamName, commentary: `Shoot-out GOAL by ${actor || selectedTeamName}!` })}
              className="min-h-[38px] rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
            >
              SO Goal ({selectedTeamName.slice(0, 8)})
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'SHOOTOUT_MISS', teamName: selectedTeamName, actorName: actor || selectedTeamName, commentary: `Shoot-out MISS/SAVE against ${actor || selectedTeamName}.` })}
              className="min-h-[38px] rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black disabled:opacity-40"
            >
              SO Miss/Save
            </button>
          </div>
          {so.winner && <div className="text-center font-black text-emerald-400">Shoot-out Winner: {so.winner}</div>}
        </div>
      )}
    </div>
  );
};
