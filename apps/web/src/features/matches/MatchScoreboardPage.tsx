import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { ShareBar } from '../../components/common/ShareBar.js';
import {
  ChevronLeft,
  Play,
  RefreshCw,
  ShieldCheck,
  MapPin,
  Clock,
  Bell,
  BellRing,
  Activity,
  Trophy,
  Zap,
} from 'lucide-react';

function getInitials(name: string): string {
  const parts = (name || 'TM').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 3).toUpperCase();
}

export const MatchScoreboardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isFollowed, toggleFollow } = usePreferences();
  const [match, setMatch] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveToast, setLiveToast] = useState('');
  const [activeTab, setActiveTab] = useState<'scorecard' | 'commentary' | 'info'>('scorecard');
  const [selectedInnings, setSelectedInnings] = useState<number>(0);

  const fetchMatch = async () => {
    try {
      const res = await api.get(`/matches/${id}`);
      if (res.data.success) setMatch(res.data.data);
    } catch (err) {
      console.error('Failed to fetch match', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatch();
    const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000/api/v1';
    const es = new EventSource(`${apiBase}/matches/${id}/stream`);
    es.onmessage = (evt) => {
      try {
        const updated = JSON.parse(evt.data);
        setMatch(updated);
        setLiveToast('Score updated');
        setTimeout(() => setLiveToast(''), 2500);
      } catch {}
    };
    const timer = setInterval(fetchMatch, 20000);
    return () => {
      es.close();
      clearInterval(timer);
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading broadcast scorecard...
      </div>
    );
  }
  if (!match) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400">
        <p className="text-base font-bold text-white">Match not found.</p>
        <Link to="/matches" className="mt-3 text-xs text-emerald-400 font-bold hover:underline">
          ← Back to Matches
        </Link>
      </div>
    );
  }

  const state = match.state || {};
  const activeEvents = (match.events || []).filter((e: any) => !e.isReverted);
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];
  const currentInnings = inningsList[selectedInnings] || inningsList[inningsList.length - 1];

  // Recent Cricket balls for visual ball-by-ball ribbon
  const recentBalls = activeEvents
    .filter((e: any) => e.eventType === 'BALL')
    .slice(0, 12)
    .reverse();

  const isLive = match.status === 'LIVE';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/matches"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ChevronLeft className="w-4 h-4" /> All Matches
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {liveToast && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black animate-pulse">
                ⚡ {liveToast}
              </span>
            )}
            <button
              onClick={() => toggleFollow({ id: match.id, type: 'match', label: match.title })}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                isFollowed(match.id)
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {isFollowed(match.id) ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              {isFollowed(match.id) ? 'Following' : 'Follow'}
            </button>
            <button
              onClick={fetchMatch}
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              to={`/matches/${match.id}/score`}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5" /> Live Scorer
            </Link>
          </div>
        </div>

        {/* BROADCAST SCOREBOARD HERO */}
        <div
          className={`rounded-3xl border overflow-hidden shadow-2xl ${
            isLive
              ? 'border-red-500/40 bg-gradient-to-br from-slate-900 via-blue-950/40 to-slate-950'
              : 'border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950'
          }`}
        >
          {/* Meta Header */}
          <div className="px-5 sm:px-8 py-3.5 border-b border-slate-800/80 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider">
                {match.sport} • {match.format}
              </span>
              {match.competitionCategory && (
                <span className="text-[11px] font-bold text-slate-400">{match.competitionCategory}</span>
              )}
              {match.isVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/30">
                  <ShieldCheck className="w-3 h-3" /> Official Verified
                </span>
              )}
            </div>

            {isLive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white text-[10px] font-black uppercase tracking-wider shadow-md">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                LIVE
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-slate-800 text-emerald-400 text-[10px] font-black uppercase">
                {match.status}
              </span>
            )}
          </div>

          {/* Match Title & Venue */}
          <div className="px-5 sm:px-8 pt-5">
            <h1 className="text-lg sm:text-2xl font-black text-white leading-snug">{match.title}</h1>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{match.venue}, {match.city}</span>
            </p>
          </div>

          {/* Team Faceoff Score Grid */}
          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
            {/* Team 1 */}
            <div className="md:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-blue-600/30 border border-emerald-500/40 flex items-center justify-center font-black text-xs sm:text-sm text-emerald-300 shrink-0">
                  {getInitials(match.team1Name)}
                </div>
                <div className="min-w-0">
                  <div className="font-black text-sm sm:text-base text-white truncate">{match.team1Name}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Home / Team 1</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xl sm:text-3xl font-black text-emerald-400 tabular-nums tracking-tight">
                  {match.team1ScoreDisplay}
                </div>
              </div>
            </div>

            {/* Center VS */}
            <div className="md:col-span-1 flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-black text-slate-300 tracking-widest">
                VS
              </span>
            </div>

            {/* Team 2 */}
            <div className="md:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-500/30 to-orange-600/30 border border-amber-500/40 flex items-center justify-center font-black text-xs sm:text-sm text-amber-300 shrink-0">
                  {getInitials(match.team2Name)}
                </div>
                <div className="min-w-0">
                  <div className="font-black text-sm sm:text-base text-white truncate">{match.team2Name}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Away / Team 2</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xl sm:text-3xl font-black text-amber-400 tabular-nums tracking-tight">
                  {match.team2ScoreDisplay}
                </div>
              </div>
            </div>
          </div>

          {/* Result / Live Situation Banner */}
          {(match.resultSummary || match.winnerName) && (
            <div className="mx-5 sm:mx-8 mb-5 px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-950/70 to-emerald-950/50 border border-blue-800/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-blue-200">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{match.resultSummary || `${match.winnerName} Won`}</span>
              </div>
              {match.sport === 'Cricket' && currentInnings && currentInnings.legalBalls > 0 && (
                <span className="text-xs font-black text-emerald-400 tabular-nums">
                  CRR: {((currentInnings.runs / currentInnings.legalBalls) * 6).toFixed(2)}
                </span>
              )}
            </div>
          )}

          {/* Cricket Recent Balls Visual Strip */}
          {match.sport === 'Cricket' && recentBalls.length > 0 && (
            <div className="px-5 sm:px-8 pb-5">
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> Recent Balls:
                </span>
                {recentBalls.map((ev: any) => {
                  const p = ev.payload || {};
                  const label = p.isWicket
                    ? 'W'
                    : p.isWide
                    ? 'WD'
                    : p.isNoBall
                    ? 'NB'
                    : p.isBye
                    ? `${p.runsOffBat || 1}B`
                    : p.isLegBye
                    ? `${p.runsOffBat || 1}LB`
                    : String(p.runsOffBat ?? ev.value ?? 0);

                  const style = p.isWicket
                    ? 'bg-red-600 text-white border-red-400'
                    : label === '6'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : label === '4'
                    ? 'bg-blue-600 text-white border-blue-400'
                    : label === 'WD' || label === 'NB'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'bg-slate-800 text-slate-200 border-slate-700';

                  return (
                    <span
                      key={ev.id}
                      title={ev.commentary}
                      className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-black tabular-nums ${style}`}
                    >
                      {label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Share Bar Footer */}
          <div className="px-5 sm:px-8 py-4 border-t border-slate-800/80 bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400">Share this scorecard:</span>
            <ShareBar
              title={`${match.title} (${match.status})`}
              text={`${match.team1Name}: ${match.team1ScoreDisplay} vs ${match.team2Name}: ${match.team2ScoreDisplay}`}
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto">
          {[
            { id: 'scorecard', label: '📊 Scorecard' },
            { id: 'commentary', label: `🎙️ Timeline (${activeEvents.length})` },
            { id: 'info', label: 'ℹ️ Match Info' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: SCORECARD */}
        {activeTab === 'scorecard' && (
          <div className="space-y-6">
            {/* CRICKET SCORECARD */}
            {match.sport === 'Cricket' && inningsList.length > 0 && (
              <>
                {/* Innings Selector */}
                {inningsList.length > 1 && (
                  <div className="flex gap-2">
                    {inningsList.map((inn: any, idx: number) => (
                      <button
                        key={inn.inningsNumber}
                        onClick={() => setSelectedInnings(idx)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                          (selectedInnings || 0) === idx
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        {inn.battingTeam} ({inn.runs}/{inn.wickets})
                      </button>
                    ))}
                  </div>
                )}

                {currentInnings && (
                  <div className="space-y-5">
                    {/* Active Crease Highlight */}
                    {isLive && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { label: 'Striker *', name: currentInnings.striker, type: 'bat' },
                          { label: 'Non-Striker', name: currentInnings.nonStriker, type: 'bat' },
                          { label: 'Current Bowler', name: currentInnings.currentBowler, type: 'bowl' },
                        ].map((slot) => {
                          const bat = currentInnings.battingCard?.find((b: any) => b.playerName === slot.name);
                          const bowl = currentInnings.bowlingCard?.find((b: any) => b.playerName === slot.name);
                          return (
                            <div key={slot.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                              <div>
                                <div className="text-[10px] font-black uppercase text-emerald-400">{slot.label}</div>
                                <div className="font-bold text-sm text-white mt-0.5">{slot.name}</div>
                              </div>
                              <div className="text-right tabular-nums">
                                {slot.type === 'bat' && bat && (
                                  <>
                                    <div className="text-lg font-black text-white">
                                      {bat.runs}<span className="text-xs text-slate-400 font-semibold">({bat.balls})</span>
                                    </div>
                                    <div className="text-[10px] text-blue-400">SR {bat.strikeRate}</div>
                                  </>
                                )}
                                {slot.type === 'bowl' && bowl && (
                                  <>
                                    <div className="text-lg font-black text-amber-400">
                                      {bowl.wickets}-{bowl.runsConceded}
                                    </div>
                                    <div className="text-[10px] text-slate-400">{bowl.overs} ov • Ec {bowl.economy}</div>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Batting Table */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                      <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
                        <h2 className="font-black text-white text-sm sm:text-base">
                          {currentInnings.battingTeam} — Batting
                        </h2>
                        <span className="font-black text-emerald-400 text-sm sm:text-base tabular-nums">
                          {currentInnings.runs}/{currentInnings.wickets} ({currentInnings.oversDisplay} ov)
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs sm:text-sm text-left">
                          <thead className="bg-slate-950/40 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                            <tr>
                              <th className="px-4 py-3">Batter</th>
                              <th className="px-3 py-3 text-right">R</th>
                              <th className="px-3 py-3 text-right">B</th>
                              <th className="px-3 py-3 text-right">4s</th>
                              <th className="px-3 py-3 text-right">6s</th>
                              <th className="px-4 py-3 text-right">SR</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {(currentInnings.battingCard || []).map((b: any) => {
                              const atCrease = !b.isOut && (b.playerName === currentInnings.striker || b.playerName === currentInnings.nonStriker);
                              return (
                                <tr key={b.playerName} className={atCrease ? 'bg-emerald-950/20' : 'hover:bg-slate-950/40'}>
                                  <td className="px-4 py-3">
                                    <div className="font-bold text-white flex items-center gap-1.5">
                                      <span>{b.playerName}</span>
                                      {atCrease && <span className="text-emerald-400 font-black">*</span>}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      {b.isOut ? b.dismissalText : 'not out'}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-right font-black text-white tabular-nums">{b.runs}</td>
                                  <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{b.balls}</td>
                                  <td className="px-3 py-3 text-right text-blue-300 tabular-nums">{b.fours}</td>
                                  <td className="px-3 py-3 text-right text-emerald-400 font-bold tabular-nums">{b.sixes}</td>
                                  <td className="px-4 py-3 text-right text-slate-300 tabular-nums">{b.strikeRate}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800 text-xs text-slate-300 flex flex-wrap justify-between gap-2">
                        <span>
                          Extras:{' '}
                          <strong className="text-white">
                            {(currentInnings.extras?.wides || 0) +
                              (currentInnings.extras?.noBalls || 0) +
                              (currentInnings.extras?.byes || 0) +
                              (currentInnings.extras?.legByes || 0)}
                          </strong>{' '}
                          (w {currentInnings.extras?.wides || 0}, nb {currentInnings.extras?.noBalls || 0}, b {currentInnings.extras?.byes || 0}, lb {currentInnings.extras?.legByes || 0})
                        </span>
                      </div>
                    </div>

                    {/* Bowling Table */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                      <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800">
                        <h2 className="font-black text-white text-sm sm:text-base">
                          {currentInnings.bowlingTeam} — Bowling
                        </h2>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs sm:text-sm text-left">
                          <thead className="bg-slate-950/40 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                            <tr>
                              <th className="px-4 py-3">Bowler</th>
                              <th className="px-3 py-3 text-right">O</th>
                              <th className="px-3 py-3 text-right">R</th>
                              <th className="px-3 py-3 text-right">W</th>
                              <th className="px-4 py-3 text-right">ECON</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {(currentInnings.bowlingCard || []).map((bw: any) => (
                              <tr key={bw.playerName} className="hover:bg-slate-950/40">
                                <td className="px-4 py-3 font-bold text-white">{bw.playerName}</td>
                                <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{bw.overs}</td>
                                <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{bw.runsConceded}</td>
                                <td className="px-3 py-3 text-right font-black text-amber-400 tabular-nums">{bw.wickets}</td>
                                <td className="px-4 py-3 text-right text-blue-400 tabular-nums">{bw.economy}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Fall of Wickets */}
                    {currentInnings.fallOfWickets?.length > 0 && (
                      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                        <h3 className="font-black text-white text-xs uppercase tracking-wider mb-3">
                          Fall of Wickets
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {currentInnings.fallOfWickets.map((f: any) => (
                            <span
                              key={f.wicketNo}
                              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                            >
                              <strong className="text-red-400">{f.wicketNo}-{f.score}</strong> ({f.batter}, {f.over} ov)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* FOOTBALL MATCH EVENTS SUMMARY */}
            {match.sport === 'Football' && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="font-black text-white text-base">Match Events & Goalscorers</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[match.team1Name, match.team2Name].map((team) => {
                    const teamEvents = (state.timeline || []).filter((t: any) => t.team === team);
                    return (
                      <div key={team} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                        <div className="font-black text-sm text-emerald-400">{team}</div>
                        {teamEvents.length === 0 ? (
                          <p className="text-xs text-slate-500">No goals recorded.</p>
                        ) : (
                          teamEvents.map((ev: any, idx: number) => (
                            <div key={idx} className="text-xs text-white flex items-center justify-between">
                              <span>⚽ {ev.player || team} {ev.assist ? `(ast: ${ev.assist})` : ''}</span>
                              <span className="font-black text-amber-400">{ev.minute}</span>
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* BADMINTON / VOLLEYBALL / TENNIS SET TABLE */}
            {(match.sport === 'Badminton' || match.sport === 'Volleyball' || match.sport === 'Tennis') && Array.isArray(state.sets) && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
                  <h2 className="font-black text-white text-base">Set-by-Set Breakdown</h2>
                  {state.servingTeam && (
                    <span className="text-xs font-bold text-emerald-400">● Serving: {state.servingTeam}</span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/40 text-slate-400 text-xs uppercase border-b border-slate-800">
                      <tr>
                        <th className="px-4 py-3">Player / Team</th>
                        {state.sets.map((s: any) => (
                          <th key={s.setNumber} className="px-4 py-3 text-center">Set {s.setNumber}</th>
                        ))}
                        <th className="px-4 py-3 text-right">Sets Won</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      <tr>
                        <td className="px-4 py-3.5 font-bold text-white">{match.team1Name}</td>
                        {state.sets.map((s: any) => (
                          <td key={s.setNumber} className={`px-4 py-3.5 text-center font-black tabular-nums ${s.team1Points > s.team2Points ? 'text-emerald-400' : 'text-slate-300'}`}>
                            {s.team1Points}
                          </td>
                        ))}
                        <td className="px-4 py-3.5 text-right font-black text-emerald-400">{state.team1SetsWon}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3.5 font-bold text-white">{match.team2Name}</td>
                        {state.sets.map((s: any) => (
                          <td key={s.setNumber} className={`px-4 py-3.5 text-center font-black tabular-nums ${s.team2Points > s.team1Points ? 'text-amber-400' : 'text-slate-300'}`}>
                            {s.team2Points}
                          </td>
                        ))}
                        <td className="px-4 py-3.5 text-right font-black text-amber-400">{state.team2SetsWon}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* BASKETBALL QUARTER TABLE */}
            {match.sport === 'Basketball' && state.quarters && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800">
                  <h2 className="font-black text-white text-base">Quarter Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/40 text-slate-400 text-xs uppercase border-b border-slate-800">
                      <tr>
                        <th className="px-4 py-3">Team</th>
                        {Object.keys(state.quarters).map((q) => (
                          <th key={q} className="px-4 py-3 text-center">{q}</th>
                        ))}
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      <tr>
                        <td className="px-4 py-3 font-bold text-white">{match.team1Name}</td>
                        {Object.values(state.quarters).map((q: any, i) => (
                          <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">{q.team1}</td>
                        ))}
                        <td className="px-4 py-3 text-right font-black text-emerald-400">{state.team1Total}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-bold text-white">{match.team2Name}</td>
                        {Object.values(state.quarters).map((q: any, i) => (
                          <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">{q.team2}</td>
                        ))}
                        <td className="px-4 py-3 text-right font-black text-amber-400">{state.team2Total}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* KABADDI BREAKDOWN */}
            {match.sport === 'Kabaddi' && state.team1 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="font-black text-white text-base">Kabaddi Points Breakdown</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                  {[
                    { label: 'Raid Points', v1: state.team1.raid, v2: state.team2.raid },
                    { label: 'Tackle Points', v1: state.team1.tackle, v2: state.team2.tackle },
                    { label: 'Bonus Points', v1: state.team1.bonus, v2: state.team2.bonus },
                    { label: 'All-Outs', v1: state.team1.allOut, v2: state.team2.allOut },
                  ].map((row) => (
                    <div key={row.label} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">{row.label}</div>
                      <div className="text-lg font-black text-white mt-1 tabular-nums">
                        <span className="text-emerald-400">{row.v1}</span> - <span className="text-amber-400">{row.v2}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: COMMENTARY TIMELINE */}
        {activeTab === 'commentary' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h2 className="font-black text-white text-base flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-emerald-400" /> Match Event Timeline
            </h2>
            {activeEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No events recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {activeEvents.map((ev: any) => (
                  <div
                    key={ev.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 text-[10px] font-black uppercase mr-2">
                        {ev.eventType}
                      </span>
                      <span className="text-slate-200">{ev.commentary}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">#{ev.sequenceNo}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MATCH INFO */}
        {activeTab === 'info' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3 text-xs">
            <h2 className="font-black text-white text-base flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-blue-400" /> Match Information
            </h2>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Sport & Format</span>
              <span className="font-bold text-white">{match.sport} ({match.format})</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Category</span>
              <span className="font-bold text-white">{match.competitionCategory}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Venue</span>
              <span className="font-bold text-white">{match.venue}, {match.city}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Scheduled Time</span>
              <span className="font-bold text-white">{match.scheduledAt}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
