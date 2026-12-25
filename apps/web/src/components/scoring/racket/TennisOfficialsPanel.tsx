import React, { useState } from 'react';
import { Ban, Clock, CloudRain, Eye, ShieldAlert } from 'lucide-react';

interface TennisOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  actor: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'play' | 'code' | 'challenge' | 'end';

export const TennisOfficialsPanel: React.FC<TennisOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  actor,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('play');
  const [codeReason, setCodeReason] = useState('RACQUET_ABUSE');
  const [immediateDefault, setImmediateDefault] = useState(false);
  const [timeRole, setTimeRole] = useState<'SERVER' | 'RECEIVER'>('SERVER');
  const [challengeOutcome, setChallengeOutcome] = useState<'SUCCESSFUL' | 'UNSUCCESSFUL'>('SUCCESSFUL');
  const [suspendReason, setSuspendReason] = useState('RAIN');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const maxCh = Number(rules.challengesPerSet ?? 3);
  const chLeft = state.challengesLeft || { team1: maxCh, team2: maxCh };
  const codeViolations: any[] = Array.isArray(state.codeViolations) ? state.codeViolations : [];
  const challengeHistory: any[] = Array.isArray(state.challengeHistory) ? state.challengeHistory : [];

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'play', label: 'Time/Play', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'code', label: 'Code', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'challenge', label: 'Challenge', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'end', label: 'End', icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Chair Umpire: Time, Code, Challenge &amp; Ops
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-lime-300 font-bold text-[10px]">
          {state.presetKey || 'ITF_BO3'} • {state.finalSetMode || 'TB7'}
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

      {tab === 'play' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'LET', commentary: 'LET — serve/point replayed.' })}
              className="min-h-[38px] px-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-black disabled:opacity-40"
            >
              Let (Replay)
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
              className="min-h-[38px] px-3 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-bold disabled:opacity-40"
            >
              Ends Changed
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'MEDICAL_TIMEOUT',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  commentary: `Medical timeout (3 min) for ${actor || selectedTeamName}.`,
                })
              }
              className="min-h-[38px] px-3 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-bold disabled:opacity-40"
            >
              MTO 3m ({selectedTeamName.slice(0, 8)})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
            <select
              value={timeRole}
              onChange={(e) => setTimeRole(e.target.value as 'SERVER' | 'RECEIVER')}
              className="min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-white"
            >
              <option value="SERVER">Server (Warn → 1st Srv Loss)</option>
              <option value="RECEIVER">Receiver (Warn → Pt Penalty)</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'TIME_VIOLATION',
                  teamName: selectedTeamName,
                  payload: { role: timeRole },
                  commentary: `Time Violation (${timeRole}) against ${selectedTeamName}.`,
                })
              }
              className="min-h-[36px] px-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black disabled:opacity-40"
            >
              Time Violation
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
            {state.isSuspended ? (
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'RESUME_PLAY',
                    commentary: 'Play resumed after suspension.',
                  })
                }
                className="w-full min-h-[38px] rounded-xl bg-emerald-500 text-slate-950 font-black inline-flex items-center justify-center gap-1.5"
              >
                Resume Suspended Match ({state.suspensionReason || 'WEATHER'})
              </button>
            ) : (
              <>
                <select
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-white"
                >
                  <option value="RAIN">Rain</option>
                  <option value="DARKNESS">Darkness</option>
                  <option value="HEAT">Extreme Heat</option>
                  <option value="SAFETY">Safety / Crowd</option>
                </select>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'SUSPEND_PLAY',
                      payload: { reason: suspendReason },
                      commentary: `Play suspended due to ${suspendReason}.`,
                    })
                  }
                  className="min-h-[36px] px-3 rounded-xl bg-slate-800 border border-slate-600 text-slate-200 font-bold inline-flex items-center gap-1"
                >
                  <CloudRain className="w-3.5 h-3.5" /> Suspend Play
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'code' && (
        <div className="space-y-2.5">
          <div className="text-[11px] text-slate-400">
            Ladder: 1st Warning → 2nd Point Penalty → 3rd Game Penalty → 4th Default
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={codeReason}
              onChange={(e) => setCodeReason(e.target.value)}
              className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="RACQUET_ABUSE">Racquet Abuse</option>
              <option value="BALL_ABUSE">Ball Abuse</option>
              <option value="AUDIBLE_OBSCENITY">Audible Obscenity</option>
              <option value="VERBAL_ABUSE">Verbal Abuse</option>
              <option value="PHYSICAL_ABUSE">Physical Abuse</option>
              <option value="COACHING">Coaching</option>
              <option value="DELAY">Delay of Game</option>
              <option value="UNSPORTSMANLIKE_CONDUCT">Unsportsmanlike Conduct</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => {
                onSendEvent({
                  eventType: 'CODE_VIOLATION',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  payload: { reason: codeReason, immediateDefault },
                  commentary: `Code Violation (${codeReason}) against ${actor || selectedTeamName}.`,
                });
                setImmediateDefault(false);
              }}
              className="min-h-[38px] px-4 rounded-xl bg-rose-600 text-white font-black disabled:opacity-40"
            >
              Issue Code
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-[11px] text-rose-300 font-bold">
            <input
              type="checkbox"
              checked={immediateDefault}
              onChange={(e) => setImmediateDefault(e.target.checked)}
              className="rounded border-slate-700"
            />
            Severe offence — immediate Default
          </label>
          {codeViolations.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {codeViolations.slice(-3).reverse().map((v, i) => (
                <div key={i}>
                  <strong>{v.step}</strong> • {v.playerName} ({v.reason}) — Set {v.setNumber}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'challenge' && (
        <div className="space-y-2.5">
          {state.elcMode || maxCh <= 0 ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              {state.elcMode ? 'Electronic Line Calling (ELC) active — no player challenges.' : 'Challenges disabled for this preset.'}
            </div>
          ) : (
            <>
              <div className="text-[11px] text-slate-400">
                Set Challenges Left — {match.team1Name}: <strong className="text-emerald-300">{chLeft.team1}</strong> • {match.team2Name}: <strong className="text-amber-300">{chLeft.team2}</strong>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setChallengeOutcome('SUCCESSFUL')}
                  className={`min-h-[38px] rounded-xl font-black border text-[10px] ${
                    challengeOutcome === 'SUCCESSFUL' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Overturned (Retain)
                </button>
                <button
                  type="button"
                  onClick={() => setChallengeOutcome('UNSUCCESSFUL')}
                  className={`min-h-[38px] rounded-xl font-black border text-[10px] ${
                    challengeOutcome === 'UNSUCCESSFUL' ? 'bg-rose-500 text-white border-rose-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Call Stands (-1)
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'CHALLENGE',
                      teamName: selectedTeamName,
                      payload: { outcome: challengeOutcome, callType: 'IN_OUT' },
                      commentary: `Hawk-Eye Challenge by ${selectedTeamName}: ${challengeOutcome}.`,
                    })
                  }
                  className="min-h-[38px] rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Log Review
                </button>
              </div>
            </>
          )}
          {challengeHistory.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {challengeHistory.slice(-3).reverse().map((c, i) => (
                <div key={i}>
                  <strong>{c.teamName}</strong> (S{c.setNumber}): {c.outcome}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'end' && (
        <div className="grid grid-cols-3 gap-2">
          {([
            { type: 'RETIREMENT', label: 'Retirement' },
            { type: 'WALKOVER', label: 'Walkover' },
            { type: 'DEFAULT', label: 'Default' },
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
      )}
    </div>
  );
};
