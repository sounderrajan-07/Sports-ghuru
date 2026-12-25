import React, { useState } from 'react';
import { AlertTriangle, Ban, Clock, Eye, ShieldAlert } from 'lucide-react';

interface VolleyballOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  actor: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'timeouts' | 'sanctions' | 'challenge' | 'faults';

export const VolleyballOfficialsPanel: React.FC<VolleyballOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  actor,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('timeouts');
  const [sanctionType, setSanctionType] = useState<'YELLOW' | 'RED' | 'EXPULSION' | 'DISQUALIFICATION'>('YELLOW');
  const [sanctionReason, setSanctionReason] = useState('');
  const [challengeType, setChallengeType] = useState<'IN_OUT' | 'BLOCK_TOUCH' | 'NET_TOUCH' | 'FOOT_FAULT' | 'ANTENNA'>('IN_OUT');
  const [challengeOutcome, setChallengeOutcome] = useState<'SUCCESSFUL' | 'UNSUCCESSFUL'>('SUCCESSFUL');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const maxTo = Number(rules.timeoutsPerSet ?? (state.isBeach ? 1 : 2));
  const maxCh = Number(rules.challengesPerSet ?? (state.isBeach ? 1 : 2));
  const sanctions: any[] = Array.isArray(state.sanctions) ? state.sanctions : [];
  const challenges: any[] = Array.isArray(state.challenges) ? state.challenges : [];

  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'timeouts', label: 'Timeouts', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'sanctions', label: 'Sanctions', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'challenge', label: 'Challenge', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'faults', label: 'Faults/FF', icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Officials: Timeouts, Sanctions &amp; Challenge
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[10px]">
          {state.isBeach ? 'FIVB Beach 2v2' : `Best of ${state.bestOfSets || 5}`}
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

      {tab === 'timeouts' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            { name: match.team1Name, st: t1 },
            { name: match.team2Name, st: t2 },
          ].map(({ name, st }) => {
            const used = Number(st.timeoutsUsedInSet ?? 0);
            const rem = Math.max(0, maxTo - used);
            return (
              <div key={name} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-black text-white truncate">{name}</div>
                  <div className="text-[11px] text-slate-400">
                    Set TOs: <strong className={rem > 0 ? 'text-emerald-400' : 'text-rose-400'}>{rem}/{maxTo} left</strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || isFinalized || rem <= 0}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'TIMEOUT',
                      teamName: name,
                      actorName: name,
                      commentary: `30s Time-out called by ${name}.`,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black shrink-0 disabled:opacity-40"
                >
                  30s TO
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'sanctions' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {([
              { s: 'YELLOW', label: 'Yellow Warning' },
              { s: 'RED', label: 'Red (Pt+Serve)' },
              { s: 'EXPULSION', label: 'Expulsion (Set)' },
              { s: 'DISQUALIFICATION', label: 'DQ (Match)' },
            ] as const).map(({ s, label }) => (
              <button
                key={s}
                type="button"
                onClick={() => setSanctionType(s)}
                className={`min-h-[38px] px-2 rounded-xl border font-bold text-[10px] ${
                  sanctionType === s
                    ? s === 'YELLOW'
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : 'bg-rose-600 text-white border-rose-400 font-black'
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
              value={sanctionReason}
              onChange={(e) => setSanctionReason(e.target.value)}
              placeholder="Reason (delay, dissent, misconduct)..."
              className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            />
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => {
                onSendEvent({
                  eventType: 'SANCTION',
                  teamName: selectedTeamName,
                  actorName: actor || selectedTeamName,
                  payload: { sanctionType, reason: sanctionReason.trim() || sanctionType },
                  commentary: `SANCTION (${sanctionType}): ${actor || selectedTeamName}.`,
                });
                setSanctionReason('');
              }}
              className="min-h-[38px] px-4 rounded-xl bg-rose-500 text-white font-black disabled:opacity-40"
            >
              Issue
            </button>
          </div>
          {sanctions.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {sanctions.slice(-3).reverse().map((s, i) => (
                <div key={i}>
                  <strong>{s.sanction}</strong> • {s.playerName} ({s.teamName}) — Set {s.setNumber}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'challenge' && (
        <div className="space-y-2.5">
          {maxCh <= 0 ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              Video challenge is disabled for this preset.
            </div>
          ) : (
            <>
              <div className="text-[11px] text-slate-400">
                Remaining Set Challenges — {match.team1Name}: <strong className="text-emerald-300">{t1.challengesLeft ?? maxCh}</strong> • {match.team2Name}: <strong className="text-amber-300">{t2.challengesLeft ?? maxCh}</strong>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['IN_OUT', 'BLOCK_TOUCH', 'NET_TOUCH', 'FOOT_FAULT', 'ANTENNA'] as const).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setChallengeType(ct)}
                    className={`min-h-[34px] px-2.5 rounded-lg border font-bold text-[10px] ${
                      challengeType === ct ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {ct.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => setChallengeOutcome('SUCCESSFUL')} className={`min-h-[38px] rounded-xl font-black border ${challengeOutcome === 'SUCCESSFUL' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  Successful (Retain)
                </button>
                <button type="button" onClick={() => setChallengeOutcome('UNSUCCESSFUL')} className={`min-h-[38px] rounded-xl font-black border ${challengeOutcome === 'UNSUCCESSFUL' ? 'bg-rose-500 text-white border-rose-400' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  Failed (Lose 1)
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'CHALLENGE',
                      teamName: selectedTeamName,
                      actorName: selectedTeamName,
                      payload: { checkType: challengeType, outcome: challengeOutcome },
                      commentary: `Challenge (${challengeType}) by ${selectedTeamName}: ${challengeOutcome}.`,
                    })
                  }
                  className="min-h-[38px] rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Log Challenge
                </button>
              </div>
            </>
          )}
          {challenges.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {challenges.slice(-3).reverse().map((c, i) => (
                <div key={i}>
                  <strong>{c.teamName}</strong>: {c.checkType} — {c.outcome} (Set {c.setNumber})
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'faults' && (
        <div className="space-y-2.5">
          <div className="text-[10px] font-black uppercase text-slate-400">Faults by {selectedTeamName} (+1 Pt to Opponent)</div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { type: 'ATTACK_ERROR', label: 'Attack Error' },
              { type: 'SERVICE_ERROR', label: 'Service Error' },
              { type: 'NET_TOUCH', label: 'Net Touch' },
              { type: 'DOUBLE_CONTACT', label: 'Double Hit' },
              { type: 'FOUR_HITS', label: 'Four Hits' },
              { type: 'POSITIONAL_FAULT', label: 'Positional Fault' },
              { type: 'ROTATION_FAULT', label: 'Rotation Fault' },
            ].map((fl) => (
              <button
                key={fl.type}
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: fl.type,
                    teamName: selectedTeamName,
                    actorName: actor || selectedTeamName,
                    commentary: `${fl.label} (${selectedTeamName}) — +1 to opponent.`,
                  })
                }
                className="min-h-[36px] px-2.5 rounded-xl bg-slate-950 border border-slate-800 text-rose-300 font-bold text-[11px] disabled:opacity-40"
              >
                {fl.label}
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[11px] text-slate-400">Incomplete team / forfeit set:</span>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'FORFEIT',
                  teamName: selectedTeamName,
                  actorName: 'Referee',
                  commentary: `FORFEIT awarded against ${selectedTeamName}.`,
                })
              }
              className="min-h-[34px] px-3 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 font-black text-[11px] disabled:opacity-40"
            >
              Forfeit {selectedTeamName}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
