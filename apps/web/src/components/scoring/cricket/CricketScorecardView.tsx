import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PlayerAvatar } from '../../ui/PlayerAvatar.js';
import { EmptyState } from '../../ui/States.js';

interface CricketScorecardViewProps {
  match: any;
  selectedInnings: number;
  onSelectInnings: (idx: number) => void;
  onInspectPlayer: (player: any, teamName: string) => void;
}

export const CricketScorecardView: React.FC<CricketScorecardViewProps> = ({
  match,
  selectedInnings,
  onSelectInnings,
  onInspectPlayer,
}) => {
  const [showPastPartnerships, setShowPastPartnerships] = useState(false);
  const [showYetToBat, setShowYetToBat] = useState(false);
  const state = match?.state || {};
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];

  if (inningsList.length === 0) {
    return (
      <EmptyState
        title="Cricket innings not started"
        description="Waiting for toss confirmation and the opening ball. Batting, bowling, extras, fall of wickets and over-by-over summary appear here live."
      />
    );
  }

  const safeIdx = selectedInnings >= 0 && selectedInnings < inningsList.length ? selectedInnings : inningsList.length - 1;
  const inn = inningsList[safeIdx] || inningsList[0];
  const isLive = String(match.status || '').toUpperCase() === 'LIVE';

  const rosterPool = [
    ...(match.lineups || []),
    ...(match.rulesConfig?.team1Roster || []),
    ...(match.rulesConfig?.team2Roster || []),
  ];
  const findEntry = (name: string) => rosterPool.find((e: any) => e.playerName === name) || { playerName: name };

  const battedNames = new Set((inn.battingCard || []).map((b: any) => String(b.playerName || '').toLowerCase()));
  const teamSideRoster =
    inn.battingTeam === match.team1Name
      ? (match.lineups || []).filter((l: any) => l.teamSide === 'TEAM1' && l.lineupStatus !== 'SUBSTITUTE')
      : (match.lineups || []).filter((l: any) => l.teamSide === 'TEAM2' && l.lineupStatus !== 'SUBSTITUTE');
  const fallbackRoster =
    teamSideRoster.length > 0
      ? teamSideRoster
      : inn.battingTeam === match.team1Name
        ? (match.rulesConfig?.team1Roster || []).filter((r: any) => !r.isSub)
        : (match.rulesConfig?.team2Roster || []).filter((r: any) => !r.isSub);
  const yetToBat = fallbackRoster
    .map((p: any) => p.playerName)
    .filter((name: string) => name && !battedNames.has(name.toLowerCase()));

  const extrasTotal =
    (inn.extras?.wides || 0) +
    (inn.extras?.noBalls || 0) +
    (inn.extras?.byes || 0) +
    (inn.extras?.legByes || 0) +
    (inn.extras?.penalty || 0);

  const curPRuns = Number(inn.currentPartnership?.runs ?? 0);
  const curPBalls = Number(inn.currentPartnership?.balls ?? 0);
  const showCurPartnership = !inn.isCompleted && (curPBalls > 0 || curPRuns > 0);
  const pastPartnerships: any[] = Array.isArray(inn.partnerships) ? inn.partnerships : [];

  return (
    <div className="space-y-4">
      {/* Innings switcher */}
      {inningsList.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {inningsList.map((item: any, idx: number) => (
            <button
              key={item.inningsNumber}
              type="button"
              onClick={() => onSelectInnings(idx)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                safeIdx === idx
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-brand-card text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              {item.battingTeam} {item.runs}/{item.wickets} ({item.oversDisplay} ov)
            </button>
          ))}
        </div>
      )}

      {/* Current Partnership (prominent) */}
      {showCurPartnership && (
        <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">Current partnership</div>
            <div className="font-bold text-white truncate">
              {inn.striker && inn.nonStriker ? `${inn.striker} & ${inn.nonStriker}` : 'Current pair'}
            </div>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <span className="font-black text-emerald-300 text-base">{curPRuns}</span>
            <span className="text-slate-300 text-xs ml-1">({curPBalls} {curPBalls === 1 ? 'ball' : 'balls'})</span>
          </div>
        </div>
      )}

      {/* Live Crease Summary (compact) */}
      {isLive && (inn.striker || inn.nonStriker || inn.currentBowler) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Batting *', name: inn.striker, type: 'bat', team: inn.battingTeam },
            { label: 'Non-striker', name: inn.nonStriker, type: 'bat', team: inn.battingTeam },
            { label: 'Bowling', name: inn.currentBowler, type: 'bowl', team: inn.bowlingTeam },
          ]
            .filter((s) => Boolean(s.name))
            .map((slot) => {
              const bat = inn.battingCard?.find((b: any) => b.playerName === slot.name);
              const bowl = inn.bowlingCard?.find((bw: any) => bw.playerName === slot.name);
              const meta = findEntry(slot.name);
              return (
                <button
                  key={slot.label}
                  type="button"
                  onClick={() => onInspectPlayer(meta, slot.team)}
                  className="bg-brand-card border border-slate-800 hover:border-emerald-500/40 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 text-left transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerAvatar
                      name={slot.name}
                      photoUrl={meta.photoUrl}
                      jerseyNumber={meta.jerseyNumber}
                      isVerified={meta.isVerified}
                      size="xs"
                      tone={slot.type === 'bowl' ? 'amber' : 'emerald'}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-emerald-300">{slot.label}</div>
                      <div className="font-bold text-sm text-white truncate">{slot.name}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    {slot.type === 'bat' && bat && (
                      <>
                        <div className="text-base font-black text-white">
                          {bat.runs}
                          <span className="text-xs text-slate-400 font-semibold">({bat.balls})</span>
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {bat.fours}×4 · {bat.sixes}×6
                        </div>
                      </>
                    )}
                    {slot.type === 'bowl' && bowl && (
                      <>
                        <div className="text-base font-black text-amber-300">
                          {bowl.wickets}-{bowl.runsConceded}
                        </div>
                        <div className="text-[11px] text-slate-300">{bowl.overs} ov</div>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
        </div>
      )}

      {/* Batting Table — ALL columns visible at 360px (Batter | R | B | 4s | 6s | SR) */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3 bg-brand-navy border-b border-slate-800 flex items-center justify-between gap-2">
          <h2 className="font-black text-white text-sm truncate">{inn.battingTeam} — Batting</h2>
          <span className="font-black text-emerald-300 text-xs sm:text-sm tabular-nums shrink-0">
            {inn.runs}/{inn.wickets} ({inn.oversDisplay} ov)
          </span>
        </div>
        <div className="w-full overflow-x-hidden">
          <table className="w-full table-fixed text-xs sm:text-sm text-left">
            <thead className="bg-slate-950/60 text-slate-300 text-[11px] sm:text-xs font-bold border-b border-slate-800">
              <tr>
                <th className="w-[41%] sm:w-[44%] pl-3 pr-1.5 py-2.5">Batter</th>
                <th className="w-[11%] px-1 py-2.5 text-right">R</th>
                <th className="w-[11%] px-1 py-2.5 text-right">B</th>
                <th className="w-[10%] px-1 py-2.5 text-right">4s</th>
                <th className="w-[10%] px-1 py-2.5 text-right">6s</th>
                <th className="w-[17%] sm:w-[14%] pl-1 pr-3 py-2.5 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {(inn.battingCard || []).map((b: any) => {
                const atCrease = !b.isOut && (b.playerName === inn.striker || b.playerName === inn.nonStriker);
                const meta = findEntry(b.playerName);
                return (
                  <tr key={b.playerName} className={atCrease ? 'bg-emerald-950/20' : 'hover:bg-slate-900/40'}>
                    <td className="pl-3 pr-1.5 py-2.5 align-top">
                      <button
                        type="button"
                        onClick={() => onInspectPlayer(meta, inn.battingTeam)}
                        className="text-left w-full min-w-0 group"
                      >
                        <div className="font-bold text-white group-hover:text-emerald-300 truncate text-xs sm:text-sm">
                          {b.playerName}
                          {atCrease && <span className="text-emerald-400 font-black ml-0.5">*</span>}
                        </div>
                        <div className="text-[11px] text-slate-300 leading-snug break-words">
                          {b.isOut ? b.dismissalText || 'out' : b.dismissalText || 'not out'}
                        </div>
                      </button>
                    </td>
                    <td className="px-1 py-2.5 text-right font-black text-white tabular-nums align-top">{b.runs}</td>
                    <td className="px-1 py-2.5 text-right text-slate-300 tabular-nums align-top">{b.balls}</td>
                    <td className="px-1 py-2.5 text-right text-slate-200 tabular-nums align-top">{b.fours ?? 0}</td>
                    <td className="px-1 py-2.5 text-right text-emerald-300 font-bold tabular-nums align-top">{b.sixes ?? 0}</td>
                    <td className="pl-1 pr-3 py-2.5 text-right text-slate-300 tabular-nums align-top">
                      {Number.isFinite(Number(b.strikeRate)) ? Number(b.strikeRate).toFixed(0) : '0'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Extras & Total */}
        <div className="px-3.5 sm:px-4 py-2.5 bg-brand-navy border-t border-slate-800 text-xs text-slate-200 flex flex-wrap justify-between gap-2">
          <span>
            Extras <strong className="text-white">{extrasTotal}</strong> (w {inn.extras?.wides || 0}, nb{' '}
            {inn.extras?.noBalls || 0}, b {inn.extras?.byes || 0}, lb {inn.extras?.legByes || 0})
          </span>
          <span className="font-black text-white tabular-nums">
            Total {inn.runs}/{inn.wickets} ({inn.oversDisplay} ov)
          </span>
        </div>

        {/* Yet to bat — collapsed to one line */}
        {yetToBat.length > 0 && (
          <div className="px-3.5 sm:px-4 py-2 border-t border-slate-800/80 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => setShowYetToBat((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="truncate">
                <strong className="text-slate-200">Yet to bat:</strong>{' '}
                {showYetToBat ? yetToBat.join(', ') : `${yetToBat.length} ${yetToBat.length === 1 ? 'player' : 'players'} (${yetToBat.slice(0, 2).join(', ')}${yetToBat.length > 2 ? '…' : ''})`}
              </span>
              {showYetToBat ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
            </button>
          </div>
        )}
      </div>

      {/* Bowling Table — Bowler | O | M | R | W | Econ all visible at 360px */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3 bg-brand-navy border-b border-slate-800">
          <h2 className="font-black text-white text-sm">{inn.bowlingTeam} — Bowling</h2>
        </div>
        <div className="w-full overflow-x-hidden">
          <table className="w-full table-fixed text-xs sm:text-sm text-left">
            <thead className="bg-slate-950/60 text-slate-300 text-[11px] sm:text-xs font-bold border-b border-slate-800">
              <tr>
                <th className="w-[41%] sm:w-[44%] pl-3 pr-1.5 py-2.5">Bowler</th>
                <th className="w-[12%] px-1 py-2.5 text-right">O</th>
                <th className="w-[10%] px-1 py-2.5 text-right">M</th>
                <th className="w-[11%] px-1 py-2.5 text-right">R</th>
                <th className="w-[10%] px-1 py-2.5 text-right">W</th>
                <th className="w-[16%] sm:w-[13%] pl-1 pr-3 py-2.5 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {(inn.bowlingCard || []).map((bw: any) => {
                const meta = findEntry(bw.playerName);
                const econ = Number(bw.economy);
                return (
                  <tr key={bw.playerName} className="hover:bg-slate-900/40">
                    <td className="pl-3 pr-1.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => onInspectPlayer(meta, inn.bowlingTeam)}
                        className="font-bold text-white hover:text-amber-300 text-left w-full truncate block text-xs sm:text-sm"
                      >
                        {bw.playerName}
                      </button>
                    </td>
                    <td className="px-1 py-2.5 text-right text-slate-300 tabular-nums">{bw.overs}</td>
                    <td className="px-1 py-2.5 text-right text-slate-300 tabular-nums">{bw.maidens || 0}</td>
                    <td className="px-1 py-2.5 text-right text-slate-200 tabular-nums">{bw.runsConceded}</td>
                    <td className="px-1 py-2.5 text-right font-black text-amber-300 tabular-nums">{bw.wickets}</td>
                    <td className="pl-1 pr-3 py-2.5 text-right text-slate-200 tabular-nums">
                      {Number.isFinite(econ) ? econ.toFixed(1) : '0.0'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fall of Wickets (one line each) */}
      {inn.fallOfWickets?.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="font-black text-white text-xs uppercase tracking-wider">Fall of wickets</h3>
          <ul className="divide-y divide-slate-800/70 text-xs text-slate-200">
            {inn.fallOfWickets.map((f: any) => (
              <li key={f.wicketNo} className="py-1.5 flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-rose-300 tabular-nums mr-1.5">
                    {f.wicketNo}-{f.score}
                  </strong>
                  {f.batter}
                </span>
                <span className="text-slate-400 tabular-nums shrink-0">{f.over} ov</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Past Partnerships (collapsed by default) */}
      {pastPartnerships.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPastPartnerships((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-200 hover:bg-slate-900/50"
          >
            <span>Past partnerships ({pastPartnerships.length})</span>
            {showPastPartnerships ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showPastPartnerships && (
            <div className="px-4 pb-3 space-y-1.5 text-xs">
              {pastPartnerships.map((p: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                >
                  <span className="font-semibold text-slate-200 truncate">
                    Wkt {p.wicketNo}: {Array.isArray(p.batters) ? p.batters.join(' & ') : 'Pair'}
                  </span>
                  <span className="font-black text-emerald-300 tabular-nums shrink-0">
                    {p.runs} ({p.balls}b)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Over-by-Over Summary */}
      {(inn.overSummaries?.length || 0) > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <h3 className="font-black text-white text-xs uppercase tracking-wider">Over-by-over</h3>
          <div className="space-y-2">
            {(inn.overSummaries || []).map((ov: any) => (
              <div
                key={ov.overNumber}
                className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    Over {ov.overNumber}
                    {ov.bowler ? ` · ${ov.bowler}` : ''}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {(ov.balls || []).map((b: string, i: number) => (
                      <span
                        key={i}
                        className={`min-w-[22px] h-5 px-1 rounded-full text-[11px] font-black flex items-center justify-center border ${
                          b === 'W'
                            ? 'bg-red-600 text-white border-red-400'
                            : b === '6'
                              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                              : b === '4'
                                ? 'bg-blue-600 text-white border-blue-400'
                                : 'bg-slate-800 text-slate-200 border-slate-700'
                        }`}
                      >
                        {b === '0' ? '•' : b}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-black text-emerald-300 tabular-nums">{ov.runs}</div>
                  <div className="text-[11px] text-slate-400">runs</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
