import React, { useState } from 'react';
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
  const [subSection, setSubSection] = useState<'all' | 'batting' | 'bowling' | 'overs'>('all');
  const state = match?.state || {};
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];

  if (inningsList.length === 0) {
    return (
      <EmptyState
        title="Cricket Innings Not Started"
        description="Waiting for toss confirmation and the opening delivery. Once scoring starts, Batting, Bowling, Extras, Fall of Wickets, Partnerships, and Over-by-Over breakdowns appear here live."
      />
    );
  }

  const safeIdx = selectedInnings >= 0 && selectedInnings < inningsList.length ? selectedInnings : inningsList.length - 1;
  const inn = inningsList[safeIdx] || inningsList[0];
  const isLive = match.status === 'LIVE';

  const rosterPool = [
    ...(match.lineups || []),
    ...(match.rulesConfig?.team1Roster || []),
    ...(match.rulesConfig?.team2Roster || []),
  ];
  const findEntry = (name: string) => rosterPool.find((e: any) => e.playerName === name) || { playerName: name };

  const extrasTotal =
    (inn.extras?.wides || 0) +
    (inn.extras?.noBalls || 0) +
    (inn.extras?.byes || 0) +
    (inn.extras?.legByes || 0) +
    (inn.extras?.penalty || 0);

  return (
    <div className="space-y-5">
      {/* Innings & View Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {inningsList.map((item: any, idx: number) => (
            <button
              key={item.inningsNumber}
              type="button"
              onClick={() => onSelectInnings(idx)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black border transition-colors ${
                safeIdx === idx
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-brand-card text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              {item.battingTeam} ({item.runs}/{item.wickets})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Full Scorecard' },
            { id: 'batting', label: 'Batting' },
            { id: 'bowling', label: 'Bowling' },
            { id: 'overs', label: 'Over-by-Over' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubSection(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap ${
                subSection === tab.id
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                  : 'bg-brand-card text-slate-300 border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Crease Summary */}
      {isLive && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Striker *', name: inn.striker, type: 'bat', team: inn.battingTeam },
            { label: 'Non-Striker', name: inn.nonStriker, type: 'bat', team: inn.battingTeam },
            { label: 'Current Bowler', name: inn.currentBowler, type: 'bowl', team: inn.bowlingTeam },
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
                  className="bg-brand-card border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      name={slot.name}
                      photoUrl={meta.photoUrl}
                      jerseyNumber={meta.jerseyNumber}
                      isVerified={meta.isVerified}
                      size="sm"
                      tone={slot.type === 'bowl' ? 'amber' : 'emerald'}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase text-emerald-400">{slot.label}</div>
                      <div className="font-bold text-sm text-white truncate">{slot.name}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    {slot.type === 'bat' && bat && (
                      <>
                        <div className="text-lg font-black text-white">
                          {bat.runs}
                          <span className="text-xs text-slate-400 font-semibold">({bat.balls})</span>
                        </div>
                        <div className="text-xs text-cyan-300">SR {bat.strikeRate}</div>
                      </>
                    )}
                    {slot.type === 'bowl' && bowl && (
                      <>
                        <div className="text-lg font-black text-amber-400">
                          {bowl.wickets}-{bowl.runsConceded}
                        </div>
                        <div className="text-xs text-slate-400">
                          {bowl.overs} ov • Ec {bowl.economy}
                        </div>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
        </div>
      )}

      {/* Batting Table */}
      {(subSection === 'all' || subSection === 'batting') && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex items-center justify-between gap-2">
            <h2 className="font-black text-white text-sm sm:text-base truncate">{inn.battingTeam} — Batting</h2>
            <span className="font-black text-emerald-400 text-sm sm:text-base tabular-nums shrink-0">
              {inn.runs}/{inn.wickets} ({inn.oversDisplay} ov)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Batter</th>
                  <th className="px-3 py-3 text-right">R</th>
                  <th className="px-3 py-3 text-right">B</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">4s</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">6s</th>
                  <th className="px-4 py-3 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {(inn.battingCard || []).map((b: any) => {
                  const atCrease = !b.isOut && (b.playerName === inn.striker || b.playerName === inn.nonStriker);
                  const meta = findEntry(b.playerName);
                  return (
                    <tr key={b.playerName} className={atCrease ? 'bg-emerald-950/20' : 'hover:bg-slate-900/50'}>
                      <td className="px-4 py-3 sticky left-0 bg-brand-card z-10">
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(meta, inn.battingTeam)}
                          className="flex items-center gap-2.5 text-left group"
                        >
                          <PlayerAvatar
                            name={b.playerName}
                            photoUrl={meta.photoUrl}
                            jerseyNumber={meta.jerseyNumber}
                            isVerified={meta.isVerified}
                            size="xs"
                            tone="emerald"
                          />
                          <div>
                            <div className="font-bold text-white group-hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap">
                              <span>{b.playerName}</span>
                              {atCrease && <span className="text-emerald-400 font-black">*</span>}
                            </div>
                            <div className={`text-xs whitespace-nowrap ${b.isOut ? 'text-rose-400 font-semibold' : 'text-slate-400'}`}>
                              {b.isOut ? b.dismissalText || 'out' : b.dismissalText || 'not out'}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right font-black text-white tabular-nums">{b.runs}</td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{b.balls}</td>
                      <td className="hidden sm:table-cell px-3 py-3 text-right text-blue-300 tabular-nums">{b.fours}</td>
                      <td className="hidden sm:table-cell px-3 py-3 text-right text-emerald-400 font-bold tabular-nums">{b.sixes}</td>
                      <td className="px-4 py-3 text-right text-slate-300 tabular-nums">{b.strikeRate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-brand-navy border-t border-slate-800 text-xs text-slate-300 flex flex-wrap justify-between gap-2">
            <span>
              Extras: <strong className="text-white">{extrasTotal}</strong> (w {inn.extras?.wides || 0}, nb{' '}
              {inn.extras?.noBalls || 0}, b {inn.extras?.byes || 0}, lb {inn.extras?.legByes || 0})
            </span>
            <span className="font-black text-white tabular-nums">
              Total: {inn.runs}/{inn.wickets} ({inn.oversDisplay} ov)
            </span>
          </div>
        </div>
      )}

      {/* Bowling Table */}
      {(subSection === 'all' || subSection === 'bowling') && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-brand-navy border-b border-slate-800">
            <h2 className="font-black text-white text-sm sm:text-base">{inn.bowlingTeam} — Bowling</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Bowler</th>
                  <th className="px-3 py-3 text-right">O</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">M</th>
                  <th className="px-3 py-3 text-right">R</th>
                  <th className="px-3 py-3 text-right">W</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">Dots</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">Wd/Nb</th>
                  <th className="px-4 py-3 text-right">ECON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {(inn.bowlingCard || []).map((bw: any) => {
                  const meta = findEntry(bw.playerName);
                  return (
                    <tr key={bw.playerName} className="hover:bg-slate-900/50">
                      <td className="px-4 py-3 sticky left-0 bg-brand-card z-10">
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(meta, inn.bowlingTeam)}
                          className="flex items-center gap-2.5 font-bold text-white hover:text-amber-300 whitespace-nowrap"
                        >
                          <PlayerAvatar
                            name={bw.playerName}
                            photoUrl={meta.photoUrl}
                            jerseyNumber={meta.jerseyNumber}
                            isVerified={meta.isVerified}
                            size="xs"
                            tone="amber"
                          />
                          <span>{bw.playerName}</span>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{bw.overs}</td>
                      <td className="hidden sm:table-cell px-3 py-3 text-right text-slate-300 tabular-nums">{bw.maidens || 0}</td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{bw.runsConceded}</td>
                      <td className="px-3 py-3 text-right font-black text-amber-400 tabular-nums">{bw.wickets}</td>
                      <td className="hidden sm:table-cell px-3 py-3 text-right text-emerald-400 tabular-nums">{bw.dotBalls || 0}</td>
                      <td className="hidden sm:table-cell px-3 py-3 text-right text-slate-400 tabular-nums">
                        {bw.wides || 0}/{bw.noBalls || 0}
                      </td>
                      <td className="px-4 py-3 text-right text-cyan-300 font-bold tabular-nums">{bw.economy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fall of Wickets & Partnerships */}
      {subSection === 'all' && (inn.fallOfWickets?.length > 0 || inn.partnerships?.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {inn.fallOfWickets?.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5">
              <h3 className="font-black text-white text-xs uppercase tracking-wider mb-3">Fall of Wickets</h3>
              <div className="flex flex-wrap gap-2">
                {inn.fallOfWickets.map((f: any) => (
                  <span
                    key={f.wicketNo}
                    className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                  >
                    <strong className="text-red-400">
                      {f.wicketNo}-{f.score}
                    </strong>{' '}
                    ({f.batter}, {f.over} ov)
                  </span>
                ))}
              </div>
            </div>
          )}

          {inn.partnerships?.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5">
              <h3 className="font-black text-white text-xs uppercase tracking-wider mb-3">Partnerships</h3>
              <div className="space-y-2 text-xs">
                {inn.partnerships.map((p: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <span className="font-bold text-slate-200 truncate">
                      Wkt {p.wicketNo}: {Array.isArray(p.batters) ? p.batters.join(' & ') : 'Pair'}
                    </span>
                    <span className="font-black text-emerald-300 tabular-nums shrink-0">
                      {p.runs} ({p.balls}b)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Over-by-Over History */}
      {(subSection === 'all' || subSection === 'overs') &&
        ((inn.overSummaries?.length || 0) > 0 || (inn.currentOverBalls?.length || 0) > 0) && (
          <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="font-black text-white text-xs uppercase tracking-wider">Over-by-Over Summary</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(inn.overSummaries || []).map((ov: any) => (
                <div
                  key={ov.overNumber}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-black text-white">
                      Over {ov.overNumber} {ov.bowler ? `• ${ov.bowler}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(ov.balls || []).map((b: string, i: number) => (
                        <span
                          key={i}
                          className={`min-w-[24px] h-6 px-1.5 rounded-full text-xs font-black flex items-center justify-center border ${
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
                    <div className="text-base font-black text-emerald-400 tabular-nums">{ov.runs}</div>
                    <div className="text-xs text-slate-400 uppercase font-bold">Runs</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
    </div>
  );
};
