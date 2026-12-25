import React, { useState } from 'react';
import { Ban, Clock, Eye, RefreshCw, ShieldAlert } from 'lucide-react';

interface BadmintonOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  actor: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'intervals' | 'challenge' | 'cards' | 'match_ops';

export const BadmintonOfficialsPanel: React.FC<BadmintonOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  actor,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('intervals');
  const [cardType, setCardType] = useState<'YELLOW' | 'RED' | 'BLACK'>('YELLOW');
  const [cardReason, setCardReason] = useState('');
  const [challengeCall, setChallengeCall] = useState<'IN_OUT' | 'NET_TOUCH' | 'SERVICE_HEIGHT' | 'FOOT_FAULT'>('IN_OUT');
  const [challengeOutcome, setChallengeOutcome] = useState<'SUCCESSFUL' | 'UNSUCCESSFUL' | 'REPLAY'>('SUCCESSFUL');
  const [faultType, setFaultType] = useState('OUT_OF_BOUNDS');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const maxCh = Number(rules.challengesPerMatch ?? 2);
  const chLeft = state.challengesLeft || { team1: maxCh, team2: maxCh };
  const cards: any[] = Array.isArray(state.cards) ? state.cards : [];
  const challengeHistory: any[] = Array.isArray(state.challengeHistory) ? state.challengeHistory : [];

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'intervals', label: 'Intervals', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'challenge', label: 'Challenge', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'cards', label: 'Cards', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'match_ops', label: 'Ops/End', icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Umpire Controls: Intervals, IRS, Cards &amp; Ops
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-purple-300 font-bold text-[10px]">
          {state.presetKey || 'BWF_3X21'} • To {state.pointsPerGame || 21} (Cap {state.goldenPointCap || 30})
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

      {tab === 'intervals' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'INTERVAL_COMPLETE',
                  commentary: 'Interval completed — play resumed.',
                })
              }
              className="min-h-[38px] px-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black disabled:opacity-40"
            >
              End Interval
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'CHANGE_ENDS_CONFIRMED',
                  commentary: 'Players changed ends.',
                })
              }
              className="min-h-[38px] px-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-black disabled:opacity-40"
            >
              Ends Changed
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'LET',
                  payload: { reason: 'INTERRUPTION' },
                  commentary: 'LET called — rally replayed.',
                })
              }
              className="min-h-[38px] px-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-black disabled:opacity-40"
            >
              Let (Replay)
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'SHUTTLE_CHANGE',
                  commentary: `Shuttle changed (total: ${(state.shuttleChanges || 0) + 1}).`,
                })
              }
              className="min-h-[38px] px-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold disabled:opacity-40"
            >
              Shuttle ({state.shuttleChanges || 0})
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'MEDICAL_TIMEOUT',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  commentary: `Medical timeout for ${actor || selectedTeamName}.`,
                })
              }
              className="min-h-[36px] px-3 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-bold disabled:opacity-40"
            >
              Medical TO ({selectedTeamName})
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'SERVICE_ERROR_CORRECTION',
                  teamName: selectedTeamName,
                  payload: { swapTeam: selectedTeamName },
                  commentary: `Service rotation corrected for ${selectedTeamName}.`,
                })
              }
              className="min-h-[36px] px-3 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Fix Service Swap
            </button>
          </div>
        </div>
      )}

      {tab === 'challenge' && (
        <div className="space-y-2.5">
          {maxCh <= 0 ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              Instant Review challenges are disabled for this preset.
            </div>
          ) : (
            <>
              <div className="text-[11px] text-slate-400">
                Remaining Unsuccessful Challenges — {match.team1Name}:{' '}
                <strong className="text-emerald-300">{chLeft.team1}</strong> • {match.team2Name}:{' '}
                <strong className="text-amber-300">{chLeft.team2}</strong>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['IN_OUT', 'NET_TOUCH', 'SERVICE_HEIGHT', 'FOOT_FAULT'] as const).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setChallengeCall(ct)}
                    className={`min-h-[34px] px-2.5 rounded-lg border font-bold text-[10px] ${
                      challengeCall === ct
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {ct.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setChallengeOutcome('SUCCESSFUL')}
                  className={`min-h-[36px] rounded-xl font-black border text-[10px] ${
                    challengeOutcome === 'SUCCESSFUL'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Won Pt (Retain)
                </button>
                <button
                  type="button"
                  onClick={() => setChallengeOutcome('REPLAY')}
                  className={`min-h-[36px] rounded-xl font-black border text-[10px] ${
                    challengeOutcome === 'REPLAY'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Replay (Retain)
                </button>
                <button
                  type="button"
                  onClick={() => setChallengeOutcome('UNSUCCESSFUL')}
                  className={`min-h-[36px] rounded-xl font-black border text-[10px] ${
                    challengeOutcome === 'UNSUCCESSFUL'
                      ? 'bg-rose-500 text-white border-rose-400'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Failed (-1)
                </button>
              </div>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'CHALLENGE',
                    teamName: selectedTeamName,
                    actorName: actor || selectedTeamName,
                    payload: { callType: challengeCall, outcome: challengeOutcome },
                    commentary: `IRS Challenge (${challengeCall}) by ${selectedTeamName}: ${challengeOutcome}.`,
                  })
                }
                className="w-full min-h-[38px] rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
              >
                Log Challenge for {selectedTeamName}
              </button>
            </>
          )}
          {challengeHistory.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {challengeHistory.slice(-3).reverse().map((c, i) => (
                <div key={i}>
                  <strong>{c.teamName}</strong> ({c.scoreAtCall}, G{c.setNumber}): {c.callType} → <strong>{c.outcome}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'cards' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { c: 'YELLOW', label: 'Yellow Warning' },
              { c: 'RED', label: 'Red (+1 Pt Opp)' },
              { c: 'BLACK', label: 'Black (DQ Match)' },
            ] as const).map(({ c, label }) => (
              <button
                key={c}
                type="button"
                onClick={() => setCardType(c)}
                className={`min-h-[38px] px-2 rounded-xl border font-bold text-[10px] ${
                  cardType === c
                    ? c === 'YELLOW'
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : c === 'RED'
                      ? 'bg-rose-600 text-white border-rose-400 font-black'
                      : 'bg-slate-200 text-slate-950 border-white font-black'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              placeholder="Reason (delay, misconduct, coaching)..."
              className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            />
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => {
                onSendEvent({
                  eventType: 'CARD',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  payload: { cardType, reason: cardReason.trim() || cardType },
                  commentary: `${cardType} CARD issued to ${actor || selectedTeamName}.`,
                });
                setCardReason('');
              }}
              className="min-h-[38px] px-4 rounded-xl bg-rose-500 text-white font-black disabled:opacity-40"
            >
              Issue
            </button>
          </div>
          {cards.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {cards.slice(-3).reverse().map((c, i) => (
                <div key={i}>
                  <strong>{c.card}</strong> • {c.playerName} ({c.teamName}) — G{c.setNumber}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'match_ops' && (
        <div className="space-y-2.5">
          <div className="text-[10px] font-black uppercase text-slate-400">
            Detailed Fault against {selectedTeamName} (+1 Pt to Opponent)
          </div>
          <div className="flex gap-2">
            <select
              value={faultType}
              onChange={(e) => setFaultType(e.target.value)}
              className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="OUT_OF_BOUNDS">Out of Bounds</option>
              <option value="SERVICE_HEIGHT_FAULT">Service Height (1.15m)</option>
              <option value="FOOT_FAULT">Foot Fault</option>
              <option value="WRONG_COURT">Wrong Service Court</option>
              <option value="NET_TOUCH">Net Touch</option>
              <option value="INVASION">Invasion Over Net</option>
              <option value="DOUBLE_HIT">Double Hit</option>
              <option value="CARRY_SLING">Carry / Sling</option>
              <option value="SERVICE_DELAY">Service Delay</option>
              <option value="DISTRACTION">Distraction</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'FAULT',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  payload: { faultType },
                  commentary: `Fault (${faultType.replace(/_/g, ' ')}) against ${actor || selectedTeamName}.`,
                })
              }
              className="min-h-[38px] px-4 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black disabled:opacity-40"
            >
              Log Fault
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
            {([
              { type: 'RETIREMENT', label: 'Retirement' },
              { type: 'WALKOVER', label: 'Walkover' },
              { type: 'NO_SHOW', label: 'No-Show' },
            ] as const).map((end) => (
              <button
                key={end.type}
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: end.type,
                    teamName: selectedTeamName,
                    actorName: selectedTeamName,
                    commentary: `${selectedTeamName} conceded match (${end.label}).`,
                  })
                }
                className="min-h-[38px] px-2 rounded-xl bg-slate-950 border border-rose-500/40 text-rose-300 font-black text-[11px] disabled:opacity-40"
              >
                {end.label} ({selectedTeamName.slice(0, 8)})
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
