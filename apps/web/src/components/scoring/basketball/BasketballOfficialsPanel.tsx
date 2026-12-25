import React, { useState } from 'react';
import { ArrowLeftRight, Clock, Eye, ShieldAlert } from 'lucide-react';

interface BasketballOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  selectedTeamName: string;
  selectedPlayer: string;
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'timeouts' | 'fouls' | 'possession' | 'irs';

export const BasketballOfficialsPanel: React.FC<BasketballOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  selectedTeamName,
  selectedPlayer,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('timeouts');
  const [lastTwoMin, setLastTwoMin] = useState(false);
  const [isCoachTech, setIsCoachTech] = useState(false);
  const [irsType, setIrsType] = useState<'BUZZER_SHOT' | 'TWO_VS_THREE' | 'FOUL_UPGRADE' | 'CLOCK_ERROR'>('BUZZER_SHOT');
  const [irsOutcome, setIrsOutcome] = useState<'CONFIRMED' | 'OVERTURNED'>('CONFIRMED');
  const [irsReason, setIrsReason] = useState('');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const is3x3 = Boolean(state.is3x3 || rules.is3x3);
  const actor = selectedPlayer || selectedTeamName;
  const irsEnabled = rules.irsEnabled !== false;
  const irsReviews: any[] = Array.isArray(state.irsReviews) ? state.irsReviews : [];
  const foulConsequences: any[] = Array.isArray(state.foulConsequences) ? state.foulConsequences : [];

  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'timeouts', label: 'Timeouts', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'fouls', label: 'Fouls', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'possession', label: 'Arrow/Clock', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
    { id: 'irs', label: 'IRS Review', icon: <Eye className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Table Officials: Timeouts, Fouls &amp; IRS
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[10px]">
          Arrow: {state.possessionArrow || match.team1Name}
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
        <div className="space-y-2.5">
          {!is3x3 && state.currentQuarter === 'Q4' && (
            <label className="flex items-center gap-2 text-amber-200 font-bold">
              <input type="checkbox" checked={lastTwoMin} onChange={(e) => setLastTwoMin(e.target.checked)} />
              Last 2:00 of Q4 (max 2 timeouts allowed)
            </label>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { name: match.team1Name, st: t1 },
              { name: match.team2Name, st: t2 },
            ].map(({ name, st }) => (
              <div key={name} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-black text-white truncate">{name}</div>
                  <div className="text-[11px] text-slate-400">
                    {is3x3
                      ? `3x3 TO used: ${st.timeoutsUsedTotal ?? 0}/1`
                      : `H1: ${st.timeoutsH1Used ?? 0}/${rules.timeoutsH1 ?? 2} • H2: ${st.timeoutsH2Used ?? 0}/${rules.timeoutsH2 ?? 3} • OT: ${st.timeoutsOtUsed ?? 0}/${rules.timeoutsPerOT ?? 1}`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() =>
                    onSendEvent({
                      eventType: 'TIMEOUT',
                      teamName: name,
                      actorName: name,
                      payload: { lastTwoMin },
                      commentary: `Time-out called by ${name}.`,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black shrink-0 disabled:opacity-40"
                >
                  {is3x3 ? '30s TO' : '60s TO'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'fouls' && (
        <div className="space-y-2.5">
          <label className="flex items-center gap-2 text-slate-200 font-bold">
            <input type="checkbox" checked={isCoachTech} onChange={(e) => setIsCoachTech(e.target.checked)} />
            Coach / Bench Technical (does not count toward player foul-out)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { type: 'PERSONAL_FOUL', label: 'Personal Foul', cls: 'bg-amber-500/20 border-amber-500/40 text-amber-200' },
              { type: 'TECHNICAL_FOUL', label: 'Technical (1 FT)', cls: 'bg-orange-500/20 border-orange-500/40 text-orange-200' },
              { type: 'UNSPORTSMANLIKE_FOUL', label: 'Unsportsmanlike', cls: 'bg-rose-500/20 border-rose-500/40 text-rose-200' },
              { type: 'DISQUALIFYING_FOUL', label: 'Disqualifying (Eject)', cls: 'bg-red-600 text-white border-red-400' },
            ].map((f) => (
              <button
                key={f.type}
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: f.type,
                    teamName: selectedTeamName,
                    actorName: isCoachTech && f.type === 'TECHNICAL_FOUL' ? `${selectedTeamName} Coach` : actor,
                    payload: { isCoach: isCoachTech && f.type === 'TECHNICAL_FOUL' },
                    commentary: `${f.label} on ${isCoachTech && f.type === 'TECHNICAL_FOUL' ? 'Coach' : actor} (${selectedTeamName}).`,
                  })
                }
                className={`min-h-[40px] px-2 rounded-xl border font-black text-[11px] disabled:opacity-40 ${f.cls}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {foulConsequences.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {foulConsequences.slice(-3).reverse().map((fc, i) => (
                <div key={i}>
                  <strong>{fc.eventType.replace(/_/g, ' ')}</strong> ({fc.teamName}):{' '}
                  {fc.freeThrows > 0 ? `${fc.freeThrows} FT` : 'Side-out'}
                  {fc.retainsPossession ? ' + Possession' : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'possession' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: 'POSSESSION_ARROW',
                teamName: selectedTeamName,
                actorName: 'Table Official',
                commentary: 'Alternating possession arrow flipped.',
              })
            }
            className="min-h-[42px] px-3 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-black disabled:opacity-40"
          >
            Flip Arrow
          </button>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: 'SHOT_CLOCK_VIOLATION',
                teamName: selectedTeamName,
                actorName: actor,
                commentary: `Shot clock violation (${selectedTeamName}) — turnover.`,
              })
            }
            className="min-h-[42px] px-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 font-black disabled:opacity-40"
          >
            Shot Clock Viol.
          </button>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: 'BUZZER_BEATER',
                teamName: selectedTeamName,
                actorName: actor,
                value: is3x3 ? 2 : 3,
                payload: { points: is3x3 ? 2 : 3, releasedBeforeBuzzer: true },
                commentary: `BUZZER BEATER by ${actor} (${selectedTeamName}) — counts!`,
              })
            }
            className="min-h-[42px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
          >
            Buzzer Beater ✓
          </button>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: 'GOALTENDING',
                teamName: selectedTeamName,
                actorName: actor,
                value: 2,
                payload: { points: 2 },
                commentary: `Goaltending called — +2 awarded to ${selectedTeamName}.`,
              })
            }
            className="min-h-[42px] px-3 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-200 font-black disabled:opacity-40"
          >
            Goaltending +2
          </button>
        </div>
      )}

      {tab === 'irs' && (
        <div className="space-y-2.5">
          {!irsEnabled ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              Instant Replay / Coach Challenge is disabled for this preset.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['BUZZER_SHOT', 'TWO_VS_THREE', 'FOUL_UPGRADE', 'CLOCK_ERROR'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setIrsType(t)}
                    className={`min-h-[36px] px-2 rounded-xl font-bold border text-[10px] ${
                      irsType === t ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {t.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['CONFIRMED', 'OVERTURNED'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setIrsOutcome(o)}
                    className={`min-h-[36px] px-3 rounded-xl font-black border text-[11px] ${
                      irsOutcome === o
                        ? o === 'OVERTURNED'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {o}
                  </button>
                ))}
                <input
                  type="text"
                  value={irsReason}
                  onChange={(e) => setIrsReason(e.target.value)}
                  placeholder="Review note..."
                  className="flex-1 min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                />
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() => {
                    onSendEvent({
                      eventType: 'IRS_REVIEW',
                      teamName: selectedTeamName,
                      actorName: 'Referee',
                      payload: { checkType: irsType, outcome: irsOutcome, reason: irsReason.trim() || irsType },
                      commentary: `IRS (${irsType}): ${irsOutcome}.`,
                    });
                    setIrsReason('');
                  }}
                  className="min-h-[36px] px-4 rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Log
                </button>
              </div>
            </>
          )}
          {irsReviews.length > 0 && (
            <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
              {irsReviews.slice(-3).reverse().map((r, i) => (
                <div key={i}>
                  <strong>{r.checkType}</strong>: {r.outcome} {r.reason ? `— ${r.reason}` : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
