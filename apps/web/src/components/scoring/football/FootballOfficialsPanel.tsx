import React, { useState } from 'react';
import { Eye, Trophy, Clock, AlertTriangle, CheckCircle2, XCircle, Ban } from 'lucide-react';

interface FootballOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  minute: string;
  half: string;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'shootout' | 'var' | 'sinbin' | 'abandon';

export const FootballOfficialsPanel: React.FC<FootballOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  minute,
  half,
  rosterPlayers,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('shootout');

  // Shootout state
  const [soSide, setSoSide] = useState<'team1' | 'team2'>('team1');
  const [soKicker, setSoKicker] = useState('');

  // VAR state
  const [varType, setVarType] = useState<'GOAL' | 'PENALTY' | 'RED_CARD' | 'MISTAKEN_IDENTITY'>('GOAL');
  const [varOutcome, setVarOutcome] = useState<'CONFIRMED' | 'OVERTURNED' | 'CHECK_COMPLETE'>('CONFIRMED');
  const [varReason, setVarReason] = useState('');

  // Sin-bin state
  const [sbSide, setSbSide] = useState<'team1' | 'team2'>('team1');
  const [sbPlayer, setSbPlayer] = useState('');

  // Abandon/Forfeit state
  const [abandonReason, setAbandonReason] = useState('');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const sentOff: string[] = state.sentOffPlayers || [];
  const so = state.penaltyShootout || { team1: 0, team2: 0, team1Kicks: 0, team2Kicks: 0, history: [] };
  const varEnabled = rules.varEnabled !== false;
  const sinBinEnabled = Boolean(rules.sinBinEnabled);
  const minPlayers = Number(rules.minPlayersRequired ?? 7);
  const varChecks: any[] = Array.isArray(state.varChecks) ? state.varChecks : [];

  const getTeamName = (s: 'team1' | 'team2') => (s === 'team1' ? match.team1Name : match.team2Name);
  const getTeamState = (s: 'team1' | 'team2') => (s === 'team1' ? t1 : t2);
  const getEntries = (s: 'team1' | 'team2') => (s === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries);

  const soTeamState = getTeamState(soSide);
  const soActive: string[] = soTeamState.activePlayers || [];
  const soConcussion: string[] = soTeamState.concussionReplacedPlayers || [];
  const soUsed: string[] = soTeamState.shootoutKickers || [];
  const nextTurnTeam =
    state.lastShootoutTeam === match.team1Name
      ? match.team2Name
      : state.lastShootoutTeam === match.team2Name
      ? match.team1Name
      : null;

  const belowMinTeam1 = (t1.activePlayers?.length ?? 11) < minPlayers;
  const belowMinTeam2 = (t2.activePlayers?.length ?? 11) < minPlayers;

  const handlePenaltyKick = (scored: boolean) => {
    const teamName = getTeamName(soSide);
    const kicker = soKicker || teamName;
    onSendEvent({
      eventType: 'PENALTY_KICK',
      teamName,
      actorName: kicker,
      value: 0,
      payload: { scored, minute, half },
      commentary: `Shoot-out Kick: ${kicker} (${teamName}) ${scored ? 'SCORED ✓' : 'MISSED / SAVED ✕'}`,
    });
    setSoKicker('');
    // Auto-alternate side for ABAB convenience
    setSoSide((prev) => (prev === 'team1' ? 'team2' : 'team1'));
  };

  const handleVarCheck = () => {
    onSendEvent({
      eventType: 'VAR_CHECK',
      teamName: match.team1Name,
      actorName: 'VAR Official',
      value: 0,
      payload: { checkType: varType, outcome: varOutcome, reason: varReason.trim() || `${varType} review`, minute, half },
      commentary: `[${minute}] VAR CHECK (${varType}): ${varOutcome}${varReason.trim() ? ` — ${varReason.trim()}` : ''}.`,
    });
    setVarReason('');
  };

  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'shootout', label: 'Shoot-out', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'var', label: 'VAR-Lite', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'sinbin', label: 'Sin-Bin', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'abandon', label: 'Forfeit', icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Officials, Shoot-out &amp; Review Controls
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[10px]">
          {rules.label || match.format || 'Pro 11v11'}
        </span>
      </div>

      {/* Tab Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 border ${
              tab === t.id
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {/* PENALTY SHOOT-OUT */}
      {tab === 'shootout' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['team1', 'team2'] as const).map((s) => {
              const nm = getTeamName(s);
              const score = s === 'team1' ? so.team1 : so.team2;
              const kicks = s === 'team1' ? so.team1Kicks : so.team2Kicks;
              return (
                <div key={s} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-black text-white truncate">{nm}</div>
                  <div className="text-xl font-black text-amber-300 tabular-nums">{score ?? 0}</div>
                  <div className="text-[10px] text-slate-400">Kicks taken: {kicks ?? 0}</div>
                </div>
              );
            })}
          </div>

          {state.shootoutDecided ? (
            <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-black">
              Shoot-out decided! Winner: {match.winnerName || 'Confirmed'} ({so.team1}-{so.team2})
            </div>
          ) : (
            <>
              <p className="text-[11px] text-slate-400">
                IFAB rules: ABAB order{nextTurnTeam ? ` (Next: ${nextTurnTeam})` : ''}, on-pitch players only (no sent-off or concussion-replaced). Shoot-out goals excluded from player stats.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex gap-1.5">
                  {(['team1', 'team2'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSoSide(s);
                        setSoKicker('');
                      }}
                      className={`flex-1 min-h-[38px] px-2 rounded-xl font-bold border truncate ${
                        soSide === s ? 'bg-amber-400 text-slate-950 border-amber-300 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                      }`}
                    >
                      {getTeamName(s)}
                    </button>
                  ))}
                </div>
                <select
                  value={soKicker}
                  onChange={(e) => setSoKicker(e.target.value)}
                  className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                >
                  <option value="">-- Select Eligible Kicker --</option>
                  {getEntries(soSide).map((p) => {
                    const isSentOff = sentOff.includes(p.playerName);
                    const isConc = soConcussion.includes(p.playerName);
                    const onPitch = soActive.length === 0 || soActive.includes(p.playerName);
                    const used = soUsed.includes(p.playerName) && soUsed.length < soActive.length;
                    const disabled = isSentOff || isConc || !onPitch || used;
                    return (
                      <option key={p.playerName} value={p.playerName} disabled={disabled}>
                        {p.playerName}
                        {isSentOff ? ' (Sent Off)' : isConc ? ' (Concussion Sub)' : !onPitch ? ' (Not On Pitch)' : used ? ' (Kicked)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || isFinalized || state.period !== 'Penalty Shootout'}
                  onClick={() => handlePenaltyKick(true)}
                  className="min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 font-black inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <CheckCircle2 className="w-4 h-4" /> Scored
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized || state.period !== 'Penalty Shootout'}
                  onClick={() => handlePenaltyKick(false)}
                  className="min-h-[42px] rounded-xl bg-rose-600 text-white font-black inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <XCircle className="w-4 h-4" /> Missed / Saved
                </button>
              </div>
              {state.period !== 'Penalty Shootout' && (
                <p className="text-[11px] text-amber-300 font-bold">
                  Press &quot;Penalties&quot; in the phase bar above to open the shoot-out.
                </p>
              )}
            </>
          )}

          {Array.isArray(so.history) && so.history.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800">
              {so.history.map((h: any) => (
                <span
                  key={h.order}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                    h.scored
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  }`}
                >
                  #{h.order} {h.kicker || h.team} {h.scored ? '✓' : '✕'}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VAR-LITE / REVIEW */}
      {tab === 'var' && (
        <div className="space-y-3">
          {!varEnabled ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              VAR / Video Review checks are disabled for this match preset.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['GOAL', 'PENALTY', 'RED_CARD', 'MISTAKEN_IDENTITY'] as const).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setVarType(ct)}
                    className={`min-h-[36px] px-2 rounded-xl font-bold border text-[10px] ${
                      varType === ct ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {ct.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['CONFIRMED', 'OVERTURNED', 'CHECK_COMPLETE'] as const).map((out) => (
                  <button
                    key={out}
                    type="button"
                    onClick={() => setVarOutcome(out)}
                    className={`min-h-[36px] px-2 rounded-xl font-bold border text-[10px] ${
                      varOutcome === out
                        ? out === 'OVERTURNED'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {out.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={varReason}
                  onChange={(e) => setVarReason(e.target.value)}
                  placeholder="Optional VAR note (e.g., offside line check)..."
                  className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                />
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={handleVarCheck}
                  className="min-h-[38px] px-4 rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Log Check
                </button>
              </div>
            </>
          )}
          {varChecks.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-slate-800 text-[11px] text-slate-300">
              {varChecks.slice(-4).reverse().map((v, idx) => (
                <div key={idx}>
                  <strong>{v.checkType}</strong> ({v.minute || '—'}): {v.outcome} {v.reason ? `— ${v.reason}` : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SIN-BIN (YOUTH / GRASSROOTS) */}
      {tab === 'sinbin' && (
        <div className="space-y-3">
          {!sinBinEnabled ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              Sin-bin temporary suspensions are only enabled in Youth / Grassroots presets (not Pro 11v11).
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex gap-1.5">
                  {(['team1', 'team2'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSbSide(s);
                        setSbPlayer('');
                      }}
                      className={`flex-1 min-h-[38px] rounded-xl font-bold border truncate px-2 ${
                        sbSide === s ? 'bg-amber-400 text-slate-950 border-amber-300 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                      }`}
                    >
                      {getTeamName(s)}
                    </button>
                  ))}
                </div>
                <select
                  value={sbPlayer}
                  onChange={(e) => setSbPlayer(e.target.value)}
                  className="min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                >
                  <option value="">-- Select player --</option>
                  {getEntries(sbSide).map((p) => (
                    <option key={p.playerName} value={p.playerName}>
                      {p.playerName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={busy || isFinalized || !sbPlayer}
                onClick={() => {
                  onSendEvent({
                    eventType: 'SIN_BIN',
                    teamName: getTeamName(sbSide),
                    actorName: sbPlayer,
                    payload: { minute, half },
                    commentary: `[${minute}] SIN-BIN: ${sbPlayer} (${getTeamName(sbSide)}) temporary suspension.`,
                  });
                  setSbPlayer('');
                }}
                className="min-h-[40px] px-4 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
              >
                Send to Sin-Bin
              </button>
              {(['team1', 'team2'] as const).map((s) => {
                const sbList: string[] = getTeamState(s).sinBinPlayers || [];
                const nm = getTeamName(s);
                return sbList.map((pl) => (
                  <div key={`${s}-${pl}`} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-950/30 border border-amber-500/30">
                    <span className="text-amber-200 font-bold">In Sin-Bin: {pl} ({nm})</span>
                    <button
                      type="button"
                      onClick={() =>
                        onSendEvent({
                          eventType: 'SIN_BIN_RELEASE',
                          teamName: nm,
                          actorName: pl,
                          payload: { minute, half },
                          commentary: `[${minute}] ${pl} (${nm}) returned from sin-bin.`,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[11px]"
                    >
                      Release
                    </button>
                  </div>
                ));
              })}
            </>
          )}
        </div>
      )}

      {/* ABANDON / FORFEIT */}
      {tab === 'abandon' && (
        <div className="space-y-3">
          {(belowMinTeam1 || belowMinTeam2) && (
            <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 font-bold inline-flex items-center gap-1.5 w-full">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Team below IFAB minimum of {minPlayers} players — record Abandon or Forfeit to finalize match.
            </div>
          )}
          <input
            type="text"
            value={abandonReason}
            onChange={(e) => setAbandonReason(e.target.value)}
            placeholder="Reason (e.g., below 7 players, severe weather, pitch unplayable)..."
            className="w-full min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'ABANDONED',
                  teamName: match.team1Name,
                  actorName: 'Referee',
                  payload: { reason: abandonReason.trim() || 'Match abandoned by referee', minute, half },
                  commentary: `Match ABANDONED: ${abandonReason.trim() || 'Referee decision'}.`,
                })
              }
              className="min-h-[40px] px-3 rounded-xl bg-slate-800 border border-slate-600 text-slate-200 font-black disabled:opacity-40"
            >
              Abandon Match
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'FORFEIT',
                  teamName: match.team1Name,
                  actorName: 'Referee',
                  payload: { reason: abandonReason.trim() || `${match.team1Name} forfeited`, minute, half },
                  commentary: `FORFEIT: ${match.team1Name} forfeited — win awarded to ${match.team2Name}.`,
                })
              }
              className="min-h-[40px] px-3 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 font-bold disabled:opacity-40"
            >
              Forfeit {match.team1Name}
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: 'FORFEIT',
                  teamName: match.team2Name,
                  actorName: 'Referee',
                  payload: { reason: abandonReason.trim() || `${match.team2Name} forfeited`, minute, half },
                  commentary: `FORFEIT: ${match.team2Name} forfeited — win awarded to ${match.team1Name}.`,
                })
              }
              className="min-h-[40px] px-3 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 font-bold disabled:opacity-40"
            >
              Forfeit {match.team2Name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
