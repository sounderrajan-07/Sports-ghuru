import React, { useMemo, useState } from 'react';
import { Award, Eye, Printer, ShieldAlert, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { generateBilingualEventCommentary } from '@sports-ghuru/shared';

interface RacketScorecardViewProps {
  match: any;
}

export const RacketScorecardView: React.FC<RacketScorecardViewProps> = ({ match }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showPoster, setShowPoster] = useState(false);

  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const isTennis = match.sport === 'Tennis';

  const playerRows = useMemo<Array<Record<string, any>>>(() => {
    const raw = match?.playerStats || state.playerStats || {};
    return Object.entries(raw).map(([name, s]: [string, any]) => ({ name, ...(s || {}) }));
  }, [match?.playerStats, state.playerStats]);

  const milestones: any[] = Array.isArray(state.milestones) ? state.milestones : [];
  const challengeHistory: any[] = Array.isArray(state.challengeHistory) ? state.challengeHistory : [];
  const cards: any[] = Array.isArray(state.cards) ? state.cards : [];
  const serviceHistory: any[] = Array.isArray(state.serviceHistory) ? state.serviceHistory : [];
  const events: any[] = Array.isArray(match?.events) ? [...match.events].filter((e) => !e.isReverted).slice(-12).reverse() : [];

  if (sets.length === 0) {
    return (
      <EmptyState
        title={`${match.sport} Match Not Started`}
        description="Game and set scores, service indicators, and match stats populate once play begins."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        {isTennis ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-lime-500/15 border border-lime-500/35 text-lime-300 font-black">
                Game: {state.pointDisplay1 ?? '0'} - {state.pointDisplay2 ?? '0'}
              </span>
              {state.isInTiebreak && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-black">
                  Tiebreak: {state.tbPoints1 ?? 0} - {state.tbPoints2 ?? 0}
                </span>
              )}
              {state.courtSide && (
                <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 font-bold">
                  {state.courtSide}
                </span>
              )}
              {state.matchPointTeam && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black uppercase">
                  Match Pt: {state.matchPointTeam}
                </span>
              )}
              {!state.matchPointTeam && state.setPointTeam && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black uppercase">
                  Set Pt: {state.setPointTeam}
                </span>
              )}
              {!state.matchPointTeam && !state.setPointTeam && state.breakPointTeam && (
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-black uppercase">
                  Break Pt: {state.breakPointTeam}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {state.currentServer && (
                <span className="font-bold text-cyan-300">● Serving: {state.currentServer}</span>
              )}
              <button
                type="button"
                onClick={() => setShowPoster(true)}
                className="min-h-[34px] px-3 rounded-xl bg-lime-500/15 border border-lime-500/40 text-lime-300 font-black inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> Poster / Sheet
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {state.serviceCourt && (
                <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-300 font-black">
                  Court: {state.serviceCourt === 'EVEN_RIGHT' ? 'RIGHT (Even)' : 'LEFT (Odd)'}
                </span>
              )}
              {state.currentReceiver && (
                <span className="text-slate-300">Receiver: {state.currentReceiver}</span>
              )}
              {state.matchPointTeam && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black uppercase">
                  Match Pt: {state.matchPointTeam}
                </span>
              )}
              {!state.matchPointTeam && state.gamePointTeam && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black uppercase">
                  Game Pt: {state.gamePointTeam}
                </span>
              )}
              {state.challengesLeft && (
                <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold">
                  IRS Left: {state.challengesLeft.team1}-{state.challengesLeft.team2}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {state.currentServer && (
                <span className="font-bold text-emerald-300">● Serving: {state.currentServer}</span>
              )}
              <button
                type="button"
                onClick={() => setShowPoster(true)}
                className="min-h-[34px] px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-black inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> Poster / Sheet
              </button>
            </div>
          </>
        )}
      </div>

      {/* Sets Table */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-white text-base">
            {isTennis ? 'ITF Set & Game Scoreboard' : `BWF Game-by-Game Scoreboard (${state.presetKey || 'BWF_3X21'})`}
          </h2>
          {!isTennis && (
            <span className="text-[11px] font-bold text-slate-400">
              {state.category || (state.isDoubles ? 'MD' : 'MS')} • Cap {state.goldenPointCap || 30}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Player / Pair</th>
                {sets.map((s: any) => (
                  <th key={s.setNumber} className="px-4 py-3 text-center">
                    {isTennis ? `Set ${s.setNumber}` : `Game ${s.setNumber}`}
                  </th>
                ))}
                {isTennis && <th className="px-4 py-3 text-center">Pts</th>}
                {!isTennis && <th className="px-4 py-3 text-center">Total Pts</th>}
                <th className="px-4 py-3 text-right">{isTennis ? 'Sets' : 'Games'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">
                  <div className="flex items-center gap-2">
                    {!isTennis && match.team1LogoUrl && (
                      <img src={match.team1LogoUrl} alt="" className="w-6 h-6 rounded-full object-cover border border-slate-700" />
                    )}
                    <span>{match.team1Name}</span>
                  </div>
                </td>
                {sets.map((s: any) => {
                  const v1 = isTennis ? s.team1Games : s.team1Points;
                  const v2 = isTennis ? s.team2Games : s.team2Points;
                  return (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${v1 > v2 ? 'text-emerald-400' : 'text-slate-300'}`}
                    >
                      {v1}
                      {s.tiebreak ? <sup className="text-xs text-amber-300 ml-0.5">{s.tiebreak.t1}</sup> : null}
                    </td>
                  );
                })}
                {isTennis && <td className="px-4 py-3.5 text-center font-black text-cyan-300 tabular-nums">{state.pointDisplay1 ?? '0'}</td>}
                {!isTennis && <td className="px-4 py-3.5 text-center font-bold text-slate-300 tabular-nums">{state.totalPointsWon?.team1 ?? 0}</td>}
                <td className="px-4 py-3.5 text-right font-black text-emerald-400 tabular-nums">{state.team1SetsWon ?? 0}</td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">
                  <div className="flex items-center gap-2">
                    {!isTennis && match.team2LogoUrl && (
                      <img src={match.team2LogoUrl} alt="" className="w-6 h-6 rounded-full object-cover border border-slate-700" />
                    )}
                    <span>{match.team2Name}</span>
                  </div>
                </td>
                {sets.map((s: any) => {
                  const v1 = isTennis ? s.team1Games : s.team1Points;
                  const v2 = isTennis ? s.team2Games : s.team2Points;
                  return (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${v2 > v1 ? 'text-amber-400' : 'text-slate-300'}`}
                    >
                      {v2}
                      {s.tiebreak ? <sup className="text-xs text-amber-300 ml-0.5">{s.tiebreak.t2}</sup> : null}
                    </td>
                  );
                })}
                {isTennis && <td className="px-4 py-3.5 text-center font-black text-amber-300 tabular-nums">{state.pointDisplay2 ?? '0'}</td>}
                {!isTennis && <td className="px-4 py-3.5 text-center font-bold text-slate-300 tabular-nums">{state.totalPointsWon?.team2 ?? 0}</td>}
                <td className="px-4 py-3.5 text-right font-black text-amber-400 tabular-nums">{state.team2SetsWon ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Tennis-Only Rich Scorecard Sections */}
      {isTennis && (
        <>
          {(milestones.length > 0 || state.firstServePct || state.breakPointsConverted) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="font-black text-white uppercase flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" /> Milestones
                </div>
                {milestones.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {milestones.map((m, i) => (
                      <div key={i} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 font-bold">
                        {m.label}: <strong className="text-white">{m.teamName}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Bagel / Ace Machine / Saved MP appear here.</p>
                )}
              </div>
              <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">1st Serve %</div>
                  <div className="font-black text-cyan-300 text-sm">
                    {state.firstServePct?.team1 ?? '—'}% / {state.firstServePct?.team2 ?? '—'}%
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Break Pts Won</div>
                  <div className="font-black text-emerald-300 text-sm">
                    {state.breakPointsConverted?.team1 ?? 0} / {state.breakPointsConverted?.team2 ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Games Held</div>
                  <div className="font-black text-white text-sm">
                    {state.serviceGamesHeld?.team1 ?? 0} / {state.serviceGamesHeld?.team2 ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Tiebreaks Won</div>
                  <div className="font-black text-amber-300 text-sm">
                    {state.tiebreaksWon?.team1 ?? 0} / {state.tiebreaksWon?.team2 ?? 0}
                  </div>
                </div>
              </div>
            </div>
          )}

          {playerRows.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">
                ITF Player Stats (Tagged Events Only)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">Player</th>
                      <th className="px-3 py-2.5 text-center">Pts</th>
                      <th className="px-3 py-2.5 text-center">Aces</th>
                      <th className="px-3 py-2.5 text-center">DF</th>
                      <th className="px-3 py-2.5 text-center">Winners</th>
                      <th className="px-3 py-2.5 text-center">UE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {playerRows.map((p) => (
                      <tr key={p.name}>
                        <td className="px-4 py-2.5 font-bold text-white">{p.name}</td>
                        <td className="px-3 py-2.5 text-center font-black text-emerald-400 tabular-nums">{p.pointsWon ?? 0}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{p.aces ?? 0}</td>
                        <td className="px-3 py-2.5 text-center text-rose-300 tabular-nums">{p.doubleFaults ?? 0}</td>
                        <td className="px-3 py-2.5 text-center text-cyan-300 tabular-nums">{p.winners ?? 0}</td>
                        <td className="px-3 py-2.5 text-center text-slate-300 tabular-nums">{p.unforcedErrors ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {events.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-white uppercase">Recent Point Log</h3>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setLang('en')} className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'en' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>EN</button>
                  <button type="button" onClick={() => setLang('ta')} className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>தமிழ்</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {events.map((ev: any, idx: number) => {
                  let parsedPayload: Record<string, any> = {};
                  try { parsedPayload = typeof ev.payloadJson === 'string' ? JSON.parse(ev.payloadJson) : (ev.payload || {}); } catch { parsedPayload = {}; }
                  const formatted = generateBilingualEventCommentary({
                    sport: 'Tennis',
                    eventType: ev.eventType,
                    sequenceNo: ev.sequenceNo,
                    actorName: ev.actorName,
                    teamName: ev.teamName,
                    value: ev.value,
                    payload: parsedPayload,
                    customCommentary: ev.commentary,
                  });
                  return (
                    <div key={ev.id || idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200">
                      {lang === 'ta' ? formatted.commentaryTa : formatted.commentaryEn}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {showPoster && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="bg-slate-950 border border-slate-700 rounded-3xl max-w-lg w-full p-6 space-y-4 text-sm text-white relative">
                <button type="button" onClick={() => setShowPoster(false)} aria-label="Close poster" className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-300">
                  <X className="w-4 h-4" />
                </button>
                <div className="text-center space-y-1">
                  <div className="text-[10px] font-black tracking-widest uppercase text-lime-400">
                    Sports Ghuru • Official Tennis Scorecard
                  </div>
                  <h3 className="text-xl font-black">{match.team1Name} vs {match.team2Name}</h3>
                  <div className="text-xs text-slate-400">
                    {state.category || 'MS'} • {state.presetKey || 'ITF_BO3'} • {sets.map((s) => `${s.team1Games}-${s.team2Games}${s.tiebreak ? `(${Math.min(s.tiebreak.t1, s.tiebreak.t2)})` : ''}`).join(', ')}
                  </div>
                </div>
                {match.resultSummary && (
                  <div className="p-3 rounded-xl bg-lime-500/15 border border-lime-500/40 text-lime-300 text-center font-black">
                    {match.resultSummary}
                  </div>
                )}
                <div className="text-[11px] text-slate-400 space-y-1 border-t border-slate-800 pt-2">
                  <div>Challenges: {(state.challengeHistory || []).length} • Code Violations: {(state.codeViolations || []).length} • Lets: {state.letsCount ?? 0}</div>
                </div>
                <button type="button" onClick={() => window.print()} className="w-full min-h-[42px] rounded-xl bg-lime-500 text-slate-950 font-black inline-flex items-center justify-center gap-2">
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Badminton-Only Rich Scorecard Sections */}
      {!isTennis && (
        <>
          {/* Match Highlights & Milestones */}
          {(milestones.length > 0 || state.longestStreak || state.shuttleChanges > 0 || state.avgRallySeconds) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-black text-white uppercase flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" /> Milestones &amp; Spotlights
                </div>
                {milestones.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {milestones.map((m, i) => (
                      <div key={i} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 font-bold">
                        {m.label}: <strong className="text-white">{m.teamName}</strong> ({m.detail})
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Milestones trigger automatically at match end.</p>
                )}
              </div>
              <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Best Streak</div>
                  <div className="font-black text-emerald-300 text-sm">
                    {state.longestStreak?.team1 ?? 0} / {state.longestStreak?.team2 ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Shuttles / Lets</div>
                  <div className="font-black text-cyan-300 text-sm">
                    {state.shuttleChanges ?? 0} / {state.letsCount ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">MP Saved</div>
                  <div className="font-black text-amber-300 text-sm">
                    {state.matchPointsSaved?.team1 ?? 0} / {state.matchPointsSaved?.team2 ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Avg Rally</div>
                  <div className="font-black text-white text-sm">
                    {state.avgRallySeconds != null ? `${state.avgRallySeconds}s` : 'Not timed'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Player Stats Table (tracked-only) */}
          {playerRows.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">
                Player Rally Stats (Tagged Events Only)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">Player</th>
                      <th className="px-3 py-2.5 text-center">Pts</th>
                      <th className="px-3 py-2.5 text-center">Aces</th>
                      <th className="px-3 py-2.5 text-center">Smash</th>
                      <th className="px-3 py-2.5 text-center">Net</th>
                      <th className="px-3 py-2.5 text-center">Errors</th>
                      <th className="px-3 py-2.5 text-center">Y/R/B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {playerRows.map((p) => (
                      <tr key={p.name}>
                        <td className="px-4 py-2.5 font-bold text-white">{p.name}</td>
                        <td className="px-3 py-2.5 text-center font-black text-emerald-400 tabular-nums">{p.pointsWon ?? 0}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{p.aces ?? 0}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{p.smashWinners ?? 0}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{p.netWinners ?? 0}</td>
                        <td className="px-3 py-2.5 text-center text-rose-300 tabular-nums">{p.unforcedErrors ?? 0}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums text-slate-300">
                          {p.yellowCards ?? 0}/{p.redCards ?? 0}/{p.blackCards ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Challenges & Cards Log */}
          {(challengeHistory.length > 0 || cards.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {challengeHistory.length > 0 && (
                <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="font-black text-cyan-300 uppercase flex items-center gap-1.5">
                    <Eye className="w-4 h-4" /> IRS Challenge History
                  </div>
                  {challengeHistory.map((c, i) => (
                    <div key={i} className="text-slate-300 border-b border-slate-800/60 pb-1 last:border-0">
                      <strong className="text-white">{c.teamName}</strong> • G{c.setNumber} ({c.scoreAtCall}): {c.callType} →{' '}
                      <strong className={c.outcome === 'UNSUCCESSFUL' ? 'text-rose-400' : 'text-emerald-400'}>{c.outcome}</strong>
                    </div>
                  ))}
                </div>
              )}
              {cards.length > 0 && (
                <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="font-black text-rose-300 uppercase flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" /> Disciplinary Cards
                  </div>
                  {cards.map((c, i) => (
                    <div key={i} className="text-slate-300 border-b border-slate-800/60 pb-1 last:border-0">
                      <strong className="text-white">{c.card}</strong> — {c.playerName} ({c.teamName}, G{c.setNumber}): {c.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bilingual EN / தமிழ் Commentary Feed */}
          {events.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-white uppercase">Recent Rally Log</h3>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'en' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ta')}
                    className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}
                  >
                    தமிழ்
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                {events.map((ev: any, idx: number) => {
                  let parsedPayload: Record<string, any> = {};
                  try { parsedPayload = typeof ev.payloadJson === 'string' ? JSON.parse(ev.payloadJson) : (ev.payload || {}); } catch { parsedPayload = {}; }
                  const formatted = generateBilingualEventCommentary({
                    sport: 'Badminton',
                    eventType: ev.eventType,
                    sequenceNo: ev.sequenceNo,
                    actorName: ev.actorName,
                    teamName: ev.teamName,
                    value: ev.value,
                    payload: parsedPayload,
                    customCommentary: ev.commentary,
                  });
                  return (
                    <div key={ev.id || idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200">
                      {lang === 'ta' ? formatted.commentaryTa : formatted.commentaryEn}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Printable Umpire Scoresheet & Match Poster Modal */}
          {showPoster && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="bg-slate-950 border border-slate-700 rounded-3xl max-w-lg w-full p-6 space-y-4 text-sm text-white relative">
                <button
                  type="button"
                  onClick={() => setShowPoster(false)}
                  aria-label="Close poster"
                  className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="text-center space-y-1">
                  <div className="text-[10px] font-black tracking-widest uppercase text-emerald-400">
                    Sports Ghuru • Official Badminton Scoresheet
                  </div>
                  <h3 className="text-xl font-black">
                    {match.team1Name} vs {match.team2Name}
                  </h3>
                  <div className="text-xs text-slate-400">
                    {state.category || 'MS'} • {state.presetKey || 'BWF_3X21'} • {sets.map((s) => `${s.team1Points}-${s.team2Points}`).join(', ')}
                  </div>
                </div>
                {match.resultSummary && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-center font-black">
                    {match.resultSummary}
                  </div>
                )}
                {milestones.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 text-xs">
                    {milestones.map((m, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 font-bold">
                        {m.label} ({m.teamName})
                      </span>
                    ))}
                  </div>
                )}
                <div className="text-[11px] text-slate-400 space-y-1 border-t border-slate-800 pt-2">
                  <div>Recent Service Sequence: {serviceHistory.slice(-6).map((h) => `${h.server} (${h.score})`).join(' → ') || 'N/A'}</div>
                  <div>Challenges: {challengeHistory.length} • Cards: {cards.length} • Shuttles Changed: {state.shuttleChanges ?? 0}</div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 font-black inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
