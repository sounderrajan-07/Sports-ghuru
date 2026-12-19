import React, { useMemo, useState } from 'react';
import { CricketWagonWheel } from './ScorecardExportCard.js';
import { PlayerAvatar } from '../ui/PlayerAvatar.js';
import {
  Activity,
  Award,
  BarChart3,
  Download,
  Flame,
  Shield,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';

interface Props {
  match: any;
}

export const MatchAnalyticsPanel: React.FC<Props> = ({ match }) => {
  const [selectedInningsIdx, setSelectedInningsIdx] = useState<number>(-1);
  const [selectedOverNum, setSelectedOverNum] = useState<number | null>(null);

  const state = match?.state || {};
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];
  const activeEvents: any[] = (match?.events || []).filter((e: any) => !e.isReverted);

  const allRosterEntries: any[] = useMemo(() => {
    const db = Array.isArray(match?.lineups) ? match.lineups : [];
    const r1 = Array.isArray(match?.rulesConfig?.team1Roster) ? match.rulesConfig.team1Roster : [];
    const r2 = Array.isArray(match?.rulesConfig?.team2Roster) ? match.rulesConfig.team2Roster : [];
    return [...db, ...r1, ...r2];
  }, [match]);

  const findPlayerMeta = (name: string) =>
    allRosterEntries.find((e) => String(e.playerName || '').toLowerCase() === String(name || '').toLowerCase()) || {
      playerName: name,
    };

  // Non-cricket events grouped for Top Performers leaderboard
  const topActors = useMemo(() => {
    const map = new Map<string, { name: string; teamName?: string; points: number; actions: number }>();
    for (const ev of activeEvents) {
      if (!ev.actorName || ev.actorName === match?.team1Name || ev.actorName === match?.team2Name) continue;
      const cur = map.get(ev.actorName) || { name: ev.actorName, teamName: ev.teamName, points: 0, actions: 0 };
      cur.points += Number(ev.value || 0);
      cur.actions += 1;
      map.set(ev.actorName, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points || b.actions - a.actions).slice(0, 4);
  }, [activeEvents, match?.team1Name, match?.team2Name]);

  if (!match) return null;

  if (match.sport === 'Cricket') {
    const safeIdx =
      selectedInningsIdx >= 0 && selectedInningsIdx < inningsList.length
        ? selectedInningsIdx
        : Math.max(0, inningsList.length - 1);
    const activeInnings = inningsList[safeIdx];

    if (!activeInnings) {
      return (
        <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-2 text-xs text-slate-400">
          <BarChart3 className="w-8 h-8 text-emerald-400 mx-auto opacity-75" />
          <div className="font-black text-white text-sm">Analytics Engine Standing By</div>
          <p>Manhattan bars, Run Worm curves, Phase splits, and Impact leaders unlock on the 1st recorded delivery.</p>
        </div>
      );
    }

    const oversData: Array<{ overNumber: number; runs: number; balls?: string[]; bowler?: string }> =
      Array.isArray(activeInnings.overSummaries) ? activeInnings.overSummaries : [];
    const maxOverRuns = Math.max(16, ...oversData.map((o) => Number(o.runs || 0)));

    // Ball-by-ball exact run distribution from innings events
    const activeInnBalls = activeEvents
      .filter((e) => e.eventType === 'BALL')
      .filter((e) => {
        // approximate innings filter if 2 innings exist
        if (inningsList.length <= 1) return true;
        const p = e.payload || {};
        const batCardNames = new Set((activeInnings.battingCard || []).map((b: any) => b.playerName));
        return batCardNames.has(e.actorName || p.striker);
      });

    const ballCounts = { dot: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0 };
    for (const ev of activeInnBalls) {
      const p = ev.payload || {};
      if (p.isWide || p.isNoBall || p.isBye || p.isLegBye || p.isWicket) continue;
      const r = Number(p.runsOffBat ?? ev.value ?? 0);
      if (r === 0) ballCounts.dot += 1;
      else if (r === 1) ballCounts.ones += 1;
      else if (r === 2) ballCounts.twos += 1;
      else if (r === 3) ballCounts.threes += 1;
      else if (r === 4) ballCounts.fours += 1;
      else if (r === 6) ballCounts.sixes += 1;
    }

    // Worm cumulative runs per over for Innings 1 & Innings 2
    const wormSeries = inningsList.map((inn: any, idx: number) => {
      let running = 0;
      const pts = (inn.overSummaries || []).map((o: any) => {
        running += Number(o.runs || 0);
        return { over: Number(o.overNumber), total: running, overRuns: Number(o.runs || 0), bowler: o.bowler };
      });
      if (pts.length === 0 && inn.runs > 0) {
        pts.push({ over: 1, total: inn.runs, overRuns: inn.runs, bowler: inn.currentBowler });
      }
      return {
        label: inn.battingTeam,
        color: idx === 0 ? '#10b981' : '#f59e0b',
        fillId: `wormFill-${idx}`,
        points: pts,
        maxTotal: running,
      };
    });

    const plottedMaxOver = Math.max(
      ...wormSeries.flatMap((s) => s.points.map((p: any) => p.over)),
      oversData.length,
      5
    );
    const maxOvers = Math.max(
      Math.min(Number(match.ruleSnapshot?.overs || match.rulesConfig?.overs || 20), Math.max(plottedMaxOver + 2, 6)),
      plottedMaxOver
    );
    const maxWormY = Math.max(24, ...wormSeries.flatMap((s) => s.points.map((p: any) => p.total)), activeInnings.runs || 0);

    // Phase splits
    const phases = [
      { label: 'Powerplay (Ov 1-6)', overs: oversData.filter((o) => o.overNumber <= 6) },
      { label: 'Middle (Ov 7-15)', overs: oversData.filter((o) => o.overNumber >= 7 && o.overNumber <= 15) },
      { label: 'Death (Ov 16+)', overs: oversData.filter((o) => o.overNumber >= 16) },
    ].map((ph) => {
      const r = ph.overs.reduce((acc, o) => acc + Number(o.runs || 0), 0);
      const w = ph.overs.reduce((acc, o) => acc + (o.balls || []).filter((b) => b === 'W').length, 0);
      const rr = ph.overs.length > 0 ? (r / ph.overs.length).toFixed(2) : '0.00';
      return { ...ph, runs: r, wickets: w, rr, count: ph.overs.length };
    });

    const batCards: any[] = Array.isArray(activeInnings.battingCard) ? activeInnings.battingCard : [];
    const bowlCards: any[] = Array.isArray(activeInnings.bowlingCard) ? activeInnings.bowlingCard : [];
    const topBatters = [...batCards].sort((a, b) => Number(b.runs) - Number(a.runs) || Number(b.strikeRate) - Number(a.strikeRate)).slice(0, 2);
    const topBowlers = [...bowlCards].sort((a, b) => Number(b.wickets) - Number(a.wickets) || Number(a.economy) - Number(b.economy)).slice(0, 2);

    const totalFours = batCards.reduce((s, b) => s + Number(b.fours || 0), 0);
    const totalSixes = batCards.reduce((s, b) => s + Number(b.sixes || 0), 0);
    const totalFoursRuns = totalFours * 4;
    const totalSixesRuns = totalSixes * 6;
    const extrasObj = activeInnings.extras || {};
    const extrasRuns =
      Number(extrasObj.wides || 0) +
      Number(extrasObj.noBalls || 0) +
      Number(extrasObj.byes || 0) +
      Number(extrasObj.legByes || 0) +
      Number(extrasObj.penalty || 0);
    const runningRuns = Math.max(0, Number(activeInnings.runs || 0) - totalFoursRuns - totalSixesRuns - extrasRuns);
    const totalRuns = Math.max(1, Number(activeInnings.runs || 0));

    const boundaryPct = activeInnings.runs > 0 ? Math.round(((totalFoursRuns + totalSixesRuns) / totalRuns) * 100) : 0;
    const dotPct = activeInnings.legalBalls > 0 ? Math.round((Number(activeInnings.dotBalls || 0) / Number(activeInnings.legalBalls)) * 100) : 0;
    const crr = Number(activeInnings.runRate || 0);
    const ballsPerOver = Number(state.ballsPerOver || 6);
    const ballsRemaining = Math.max(0, Number(state.maxOvers || 20) * ballsPerOver - Number(activeInnings.legalBalls || 0));
    const winProb1 = state.winProbability?.team1 ?? 50;
    const winProb2 = state.winProbability?.team2 ?? 50;

    const inspectedOver =
      oversData.find((o) => o.overNumber === selectedOverNum) || oversData[oversData.length - 1] || null;

    const partnerships: any[] = Array.isArray(activeInnings.partnerships) ? activeInnings.partnerships : [];
    const maxPartRuns = Math.max(1, ...partnerships.map((p) => Number(p.runs || 0)));

    const exportStatsReport = () => {
      const reportLines = [
        `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${match.title} - Official Statistics Report</title>`,
        `<style>body{font-family:system-ui,-apple-system,sans-serif;background:#020617;color:#f1f5f9;padding:32px;max-width:960px;margin:0 auto;}h1,h2,h3{margin:0 0 8px;}table{width:100%;border-collapse:collapse;margin:12px 0 24px;font-size:13px;}th,td{padding:8px 10px;border-bottom:1px solid #1e293b;text-align:left;}th{color:#94a3b8;text-transform:uppercase;font-size:11px;}.card{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px;margin-bottom:16px;}</style></head><body>`,
        `<h1>${match.title} — Official Match &amp; Statistics Report</h1>`,
        `<p style="color:#94a3b8">${match.sport} • ${match.format} • ${match.venue}, ${match.city} • Status: ${match.status}</p>`,
        match.resultSummary ? `<div class="card"><strong>Result Summary:</strong> ${match.resultSummary}</div>` : '',
        ...inningsList.map((inn: any) => {
          const batRows = (inn.battingCard || [])
            .map(
              (b: any) =>
                `<tr><td><strong>${b.playerName}</strong><br/><small style="color:#94a3b8">${
                  b.isOut ? b.dismissalText || 'out' : b.dismissalText || 'not out'
                }</small></td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours || 0}</td><td>${b.sixes || 0}</td><td>${b.strikeRate}</td><td>${
                  b.shotZones ? Object.entries(b.shotZones).map(([k, v]) => `${k}: ${v}`).join(', ') : '—'
                }</td></tr>`
            )
            .join('');
          const bowlRows = (inn.bowlingCard || [])
            .map(
              (bw: any) =>
                `<tr><td><strong>${bw.playerName}</strong></td><td>${bw.overs}</td><td>${bw.maidens || 0}</td><td>${bw.runsConceded}</td><td><strong>${bw.wickets}</strong></td><td>${bw.economy}</td><td>${bw.dotBalls || 0}</td></tr>`
            )
            .join('');
          const zoneStr = Object.entries(inn.shotZones || {})
            .map(([k, v]) => `${k}: ${v} runs`)
            .join(' • ');
          return `<div class="card"><h2>${inn.battingTeam} — ${inn.runs}/${inn.wickets} (${inn.oversDisplay} ov • RR ${inn.runRate})</h2>${
            zoneStr ? `<p style="color:#34d399;font-size:12px;">Shot Zones: ${zoneStr}</p>` : ''
          }<table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th>Shot Zones</th></tr></thead><tbody>${batRows}</tbody></table><table><thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th><th>Dots</th></tr></thead><tbody>${bowlRows}</tbody></table></div>`;
        }),
        `</body></html>`,
      ].join('');
      const blob = new Blob([reportLines], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(match.title || 'match').replace(/\s+/g, '-').toLowerCase()}-stats-report.html`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <div className="space-y-5 text-xs">
        {/* Header Bar + Stats Report Export */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="flex flex-wrap items-center gap-2">
            {inningsList.length > 1 &&
              inningsList.map((inn: any, i: number) => (
                <button
                  key={inn.inningsNumber}
                  type="button"
                  onClick={() => {
                    setSelectedInningsIdx(i);
                    setSelectedOverNum(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-black border transition ${
                    safeIdx === i
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {inn.battingTeam} ({inn.runs}/{inn.wickets})
                </button>
              ))}
          </div>
          <button
            type="button"
            onClick={exportStatsReport}
            className="px-3.5 py-1.5 rounded-xl bg-slate-950 hover:bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-black inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Official Stats Report
          </button>
        </div>

        {/* Top 4 Broadcast KPI Command Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-950/60 to-slate-950 border border-emerald-500/30">
            <div className="text-xs font-black uppercase text-emerald-400">Current Tempo</div>
            <div className="text-xl font-black text-white mt-1 tabular-nums">{crr.toFixed(2)} RPO</div>
            <div className="text-xs text-slate-400 mt-0.5">
              {activeInnings.runs}/{activeInnings.wickets} in {activeInnings.oversDisplay} ov
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-blue-950/60 to-slate-950 border border-blue-500/30">
            <div className="text-xs font-black uppercase text-blue-400">Boundary Impact</div>
            <div className="text-xl font-black text-white mt-1 tabular-nums">{boundaryPct}% Runs</div>
            <div className="text-xs text-slate-400 mt-0.5">
              {totalFours} Fours ({totalFoursRuns}) • {totalSixes} Sixes ({totalSixesRuns})
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-950/50 to-slate-950 border border-amber-500/30">
            <div className="text-xs font-black uppercase text-amber-400">Bowling Pressure</div>
            <div className="text-xl font-black text-white mt-1 tabular-nums">{dotPct}% Dots</div>
            <div className="text-xs text-slate-400 mt-0.5">
              {activeInnings.dotBalls || 0} dot balls • {extrasRuns} extras
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-950/50 to-slate-950 border border-purple-500/30">
            <div className="text-xs font-black uppercase text-purple-300">Chase / Boundary Clock</div>
            <div className="text-xl font-black text-white mt-1 tabular-nums">
              {activeInnings.target ? `Need ${Math.max(0, activeInnings.target - activeInnings.runs)}` : `${activeInnings.ballsSinceLastBoundary || 0}b`}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {activeInnings.target ? `Target ${activeInnings.target} (${ballsRemaining}b left)` : 'Balls since last boundary'}
            </div>
          </div>
        </div>

        {/* Win Probability & Projected Score Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" /> Win Predictor &amp; Matchups
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-black">
                LIVE PROBABILITY
              </span>
            </div>
            <div className="flex justify-between font-black text-xs">
              <span className="text-emerald-400">{match.team1Name}: {winProb1}%</span>
              <span className="text-amber-400">{match.team2Name}: {winProb2}%</span>
            </div>
            <div className="h-3.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex p-0.5">
              <div style={{ width: `${winProb1}%` }} className="bg-gradient-to-r from-emerald-500 to-teal-400 rounded-l-full transition-all duration-500" />
              <div style={{ width: `${winProb2}%` }} className="bg-gradient-to-r from-amber-400 to-orange-500 rounded-r-full transition-all duration-500" />
            </div>

            {/* Phase Split Mini Grid */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {phases.map((ph) => (
                <div key={ph.label} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs font-black text-slate-400 uppercase truncate">{ph.label}</div>
                  <div className="font-black text-white text-sm mt-0.5 tabular-nums">
                    {ph.count > 0 ? `${ph.runs}/${ph.wickets}` : '--'}
                  </div>
                  <div className="text-xs text-cyan-300 font-bold">
                    {ph.count > 0 ? `RR ${ph.rr}` : 'Pending'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-white flex items-center gap-1.5">
                <Target className="w-4 h-4 text-cyan-400" /> Projected Final Score Scenarios
              </span>
              <span className="text-xs text-slate-400 font-bold">{ballsRemaining} legal balls remaining</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: `At CRR (${crr.toFixed(1)})`, rpo: crr || 6, accent: 'border-emerald-500/40 text-emerald-300' },
                { label: '8.0 RPO', rpo: 8, accent: 'border-slate-800 text-white' },
                { label: '10.0 RPO', rpo: 10, accent: 'border-slate-800 text-blue-300' },
                { label: '12.0 RPO', rpo: 12, accent: 'border-slate-800 text-amber-300' },
              ].map((proj) => {
                const projTotal = Math.round(Number(activeInnings.runs || 0) + (ballsRemaining / ballsPerOver) * proj.rpo);
                return (
                  <div key={proj.label} className={`p-2.5 rounded-xl bg-slate-900 border ${proj.accent}`}>
                    <div className="text-xs text-slate-400 truncate">{proj.label}</div>
                    <div className="font-black text-lg mt-0.5 tabular-nums">{projTotal}</div>
                  </div>
                );
              })}
            </div>

            {/* Scoring Run Composition Bar + Chips */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap justify-between gap-2 text-xs font-bold">
                <span className="text-slate-300">0s:{ballCounts.dot} • 1s:{ballCounts.ones} • 2s:{ballCounts.twos}</span>
                <span className="text-blue-300">4s: {totalFoursRuns} ({Math.round((totalFoursRuns / totalRuns) * 100)}%)</span>
                <span className="text-emerald-300">6s: {totalSixesRuns} ({Math.round((totalSixesRuns / totalRuns) * 100)}%)</span>
                <span className="text-amber-300">Ext: {extrasRuns}</span>
              </div>
              <div className="h-3 rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex p-0.5">
                <div style={{ width: `${(runningRuns / totalRuns) * 100}%` }} className="bg-slate-400 rounded-l-full" />
                <div style={{ width: `${(totalFoursRuns / totalRuns) * 100}%` }} className="bg-blue-500" />
                <div style={{ width: `${(totalSixesRuns / totalRuns) * 100}%` }} className="bg-emerald-400" />
                <div style={{ width: `${(extrasRuns / totalRuns) * 100}%` }} className="bg-amber-400 rounded-r-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Key Impact Performers (With Athlete Avatars!) */}
        {(topBatters.length > 0 || topBowlers.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="font-black text-emerald-400 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Award className="w-4 h-4" /> Batting Leaders ({activeInnings.battingTeam})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topBatters.map((b: any) => {
                  const meta = findPlayerMeta(b.playerName);
                  return (
                    <div key={b.playerName} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar name={b.playerName} photoUrl={meta.photoUrl} jerseyNumber={meta.jerseyNumber} isVerified={meta.isVerified} size="sm" tone="emerald" />
                        <div className="min-w-0">
                          <div className="font-black text-white truncate">{b.playerName}</div>
                          <div className="text-xs text-slate-400">4s:{b.fours || 0} 6s:{b.sixes || 0} • SR {b.strikeRate}</div>
                        </div>
                      </div>
                      <div className="font-black text-base text-emerald-300 shrink-0 tabular-nums">
                        {b.runs}<span className="text-xs text-slate-400 font-normal">({b.balls})</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="font-black text-amber-400 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Shield className="w-4 h-4" /> Bowling Leaders ({activeInnings.bowlingTeam})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topBowlers.map((bw: any) => {
                  const meta = findPlayerMeta(bw.playerName);
                  return (
                    <div key={bw.playerName} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar name={bw.playerName} photoUrl={meta.photoUrl} jerseyNumber={meta.jerseyNumber} isVerified={meta.isVerified} size="sm" tone="amber" />
                        <div className="min-w-0">
                          <div className="font-black text-white truncate">{bw.playerName}</div>
                          <div className="text-xs text-slate-400">{bw.overs} ov • Dots:{bw.dotBalls || 0} • Ec {bw.economy}</div>
                        </div>
                      </div>
                      <div className="font-black text-base text-amber-300 shrink-0 tabular-nums">
                        {bw.wickets}-{bw.runsConceded}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Interactive Manhattan Chart + Ball-by-Ball Over Inspector */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-white flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-blue-400" /> Interactive Manhattan Over-by-Over Runs ({activeInnings.battingTeam})
            </span>
            <span className="text-xs text-slate-400">Tap any over bar to inspect exact ball-by-ball outcomes</span>
          </div>

          {oversData.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              Complete Over 1 (6 legal deliveries) to unlock interactive Manhattan bars &amp; over logs.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Grid-lined Manhattan Stage */}
              <div className="relative h-44 bg-slate-900/60 border border-slate-800/80 rounded-2xl px-4 pt-6 pb-2 flex items-end gap-3 overflow-x-auto">
                {/* Horizontal Reference Lines */}
                {[25, 50, 75].map((pct) => (
                  <div
                    key={pct}
                    style={{ bottom: `${pct}%` }}
                    className="pointer-events-none absolute inset-x-3 border-t border-dashed border-slate-800 flex items-center"
                  >
                    <span className="text-[8px] text-slate-600 font-bold -mt-3">
                      {Math.round((pct / 100) * maxOverRuns)}
                    </span>
                  </div>
                ))}

                {oversData.map((o) => {
                  const heightPct = Math.max(10, Math.round((Number(o.runs || 0) / maxOverRuns) * 100));
                  const wktsInOver = (o.balls || []).filter((b) => b === 'W').length;
                  const isActiveOver = inspectedOver?.overNumber === o.overNumber;
                  return (
                    <button
                      key={o.overNumber}
                      type="button"
                      onClick={() => setSelectedOverNum(o.overNumber)}
                      className={`relative z-10 flex flex-col items-center justify-end min-w-[44px] h-full gap-1 px-1.5 rounded-xl transition ${
                        isActiveOver ? 'bg-slate-800/70 ring-1 ring-emerald-400/50' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {wktsInOver > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-xs font-black shadow">
                          {wktsInOver}W
                        </span>
                      )}
                      <span className="text-xs font-black text-white tabular-nums">{o.runs}</span>
                      <div
                        style={{ height: `${Math.min(78, heightPct * 0.78)}%` }}
                        className={`w-7 rounded-t-lg transition-all shadow-md ${
                          Number(o.runs) >= 14
                            ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                            : Number(o.runs) >= 8
                            ? 'bg-gradient-to-t from-blue-700 to-blue-400'
                            : 'bg-gradient-to-t from-slate-700 to-slate-500'
                        }`}
                      />
                      <span className="text-xs text-slate-300 font-black">O{o.overNumber}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Over Ball-by-Ball Inspector Card */}
              {inspectedOver && (
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-black text-white text-xs">
                      Over {inspectedOver.overNumber} • Bowler:{' '}
                      <span className="text-amber-300">{inspectedOver.bowler || 'Unknown'}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Runs Conceded: <strong className="text-emerald-300">{inspectedOver.runs}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(inspectedOver.balls || []).map((bTag: string, bi: number) => (
                      <span
                        key={bi}
                        className={`min-w-[28px] h-7 px-1.5 rounded-full flex items-center justify-center text-xs font-black ${
                          bTag === 'W'
                            ? 'bg-red-600 text-white'
                            : bTag === '6'
                            ? 'bg-emerald-500 text-slate-950'
                            : bTag === '4'
                            ? 'bg-blue-600 text-white'
                            : bTag.includes('Wd') || bTag.includes('Nb')
                            ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                            : 'bg-slate-950 border border-slate-700 text-slate-200'
                        }`}
                      >
                        {bTag === '0' ? '•' : bTag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Worm Chart SVG + Partnerships Timeline + Wagon Wheel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            {/* Worm Chart */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400" /> Cumulative Run Progression Worm
                </span>
                <div className="flex items-center gap-3 text-xs font-bold">
                  {wormSeries.map((s) => (
                    <span key={s.label} className="inline-flex items-center gap-1" style={{ color: s.color }}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
              {wormSeries.every((s) => s.points.length === 0) ? (
                <div className="py-8 text-center text-slate-500">Worm curve renders smoothly as overs complete.</div>
              ) : (
                <svg viewBox="0 0 360 155" className="w-full h-44 bg-slate-900/60 border border-slate-800/80 rounded-xl p-2">
                  <defs>
                    {wormSeries.map((s) => (
                      <linearGradient key={s.fillId} id={s.fillId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                        <stop offset="100%" stopColor={s.color} stopOpacity="0.0" />
                      </linearGradient>
                    ))}
                  </defs>
                  {/* Grid Lines */}
                  {[0.25, 0.5, 0.75].map((frac) => {
                    const y = 130 - frac * 110;
                    return (
                      <g key={frac}>
                        <line x1="30" y1={y} x2="345" y2={y} stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
                        <text x="4" y={y + 3} fill="#64748b" fontSize="8">{Math.round(frac * maxWormY)}</text>
                      </g>
                    );
                  })}
                  <line x1="30" y1="15" x2="30" y2="130" stroke="#334155" strokeWidth="1" />
                  <line x1="30" y1="130" x2="345" y2="130" stroke="#334155" strokeWidth="1" />
                  <text x="4" y="18" fill="#94a3b8" fontSize="8.5" fontWeight="bold">{maxWormY}</text>
                  <text x="12" y="132" fill="#94a3b8" fontSize="8">0</text>
                  <text x="320" y="144" fill="#94a3b8" fontSize="8">Ov {maxOvers}</text>

                  {wormSeries.map((series) => {
                    const coords = [
                      { x: 30, y: 130 },
                      ...series.points.map((pt: any) => ({
                        x: 30 + (pt.over / maxOvers) * 310,
                        y: 130 - (pt.total / maxWormY) * 112,
                        over: pt.over,
                        total: pt.total,
                      })),
                    ];
                    const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
                    const areaPts = `${linePts} ${coords[coords.length - 1].x.toFixed(1)},130 30,130`;
                    return (
                      <g key={series.label}>
                        <polygon fill={`url(#${series.fillId})`} points={areaPts} />
                        <polyline fill="none" stroke={series.color} strokeWidth="2.8" strokeLinecap="round" points={linePts} />
                        {series.points.map((pt: any) => {
                          const x = 30 + (pt.over / maxOvers) * 310;
                          const y = 130 - (pt.total / maxWormY) * 112;
                          return (
                            <g key={pt.over}>
                              <circle cx={x} cy={y} r="4" fill={series.color} stroke="#020617" strokeWidth="1.5" />
                              <text x={x} y={y - 7} textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontWeight="bold">
                                {pt.total}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Partnerships Progress Bars */}
            {partnerships.length > 0 && (
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="font-black text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-400" /> Wicket Partnerships
                </div>
                <div className="space-y-2">
                  {partnerships.map((pt: any, pi: number) => (
                    <div key={pi} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-bold">
                          Wicket {pt.wicketNo}: {Array.isArray(pt.batters) ? pt.batters.join(' & ') : 'Pair'}
                        </span>
                        <span className="text-emerald-300 font-black tabular-nums">
                          {pt.runs} runs ({pt.balls}b)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          style={{ width: `${Math.max(8, Math.round((Number(pt.runs || 0) / maxPartRuns) * 100))}%` }}
                          className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <CricketWagonWheel shotZones={activeInnings.shotZones || {}} />
          </div>
        </div>
      </div>
    );
  }

  // Rich Multi-Sport Analysis (Football / Kabaddi / Basketball / Volleyball / Racket)
  const t1Events = activeEvents.filter((e) => e.teamName === match.team1Name).length;
  const t2Events = activeEvents.filter((e) => e.teamName === match.team2Name).length;
  const totalActions = Math.max(1, t1Events + t2Events);
  const t1Share = Math.round((t1Events / totalActions) * 100);

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-black text-white flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-400" /> {match.sport} Momentum &amp; Action Dominance
          </span>
          <span className="text-xs text-slate-400">{activeEvents.length} official events</span>
        </div>
        <div className="flex justify-between font-black">
          <span className="text-emerald-400">{match.team1Name}: {t1Events} actions ({t1Share}%)</span>
          <span className="text-amber-400">{match.team2Name}: {t2Events} actions ({100 - t1Share}%)</span>
        </div>
        <div className="h-3.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex p-0.5">
          <div style={{ width: `${t1Share}%` }} className="bg-emerald-500 rounded-l-full transition-all" />
          <div style={{ width: `${100 - t1Share}%` }} className="bg-amber-400 rounded-r-full transition-all" />
        </div>
      </div>

      {topActors.length > 0 && (
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="font-black text-amber-400 text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" /> Match Impact Performers
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {topActors.map((a) => {
              const meta = findPlayerMeta(a.name);
              return (
                <div key={a.name} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar name={a.name} photoUrl={meta.photoUrl} jerseyNumber={meta.jerseyNumber} isVerified={meta.isVerified} size="sm" />
                    <div className="min-w-0">
                      <div className="font-black text-white truncate">{a.name}</div>
                      <div className="text-xs text-slate-400">{a.teamName || match.sport} • {a.actions} plays</div>
                    </div>
                  </div>
                  <span className="font-black text-emerald-300 text-sm shrink-0">{a.points} pts</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {match.sport === 'Kabaddi' && state.team1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { name: match.team1Name, d: state.team1, accent: 'text-emerald-400' },
            { name: match.team2Name, d: state.team2, accent: 'text-amber-400' },
          ].map((item) => (
            <div key={item.name} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className={`font-black ${item.accent}`}>{item.name} Mat Breakdown</div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-slate-900"><div className="text-xs text-slate-400">Raid</div><div className="font-black text-white">{item.d.raid}</div></div>
                <div className="p-2 rounded-lg bg-slate-900"><div className="text-xs text-slate-400">Tackle</div><div className="font-black text-white">{item.d.tackle}</div></div>
                <div className="p-2 rounded-lg bg-slate-900"><div className="text-xs text-slate-400">Bonus</div><div className="font-black text-white">{item.d.bonus}</div></div>
                <div className="p-2 rounded-lg bg-slate-900"><div className="text-xs text-slate-400">All-Outs</div><div className="font-black text-amber-300">{item.d.allOut}</div></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
