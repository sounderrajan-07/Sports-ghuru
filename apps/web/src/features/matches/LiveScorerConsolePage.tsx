import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  ChevronLeft,
  RotateCcw,
  Play,
  Pause,
  CheckCircle2,
  ArrowLeftRight,
  Lock,
  WifiOff,
  RefreshCw,
} from 'lucide-react';

export const LiveScorerConsolePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const [match, setMatch] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const queueKey = `sg_offline_queue_${id}`;
  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(`sg_offline_queue_${id}`) || '[]');
    } catch {
      return [];
    }
  });

  // Cricket active player state
  const [striker, setStriker] = useState('Batter 1');
  const [nonStriker, setNonStriker] = useState('Batter 2');
  const [bowler, setBowler] = useState('Bowler 1');
  const [wicketType, setWicketType] = useState('Bowled');
  const [fielder, setFielder] = useState('');
  const [nextBatter, setNextBatter] = useState('');
  const [showWicketPanel, setShowWicketPanel] = useState(false);

  // Non-cricket actor input
  const [actorName, setActorName] = useState('');
  const [minuteInput, setMinuteInput] = useState("45'");

  const loadMatch = async () => {
    try {
      const res = await api.get(`/matches/${id}`);
      if (res.data.success) {
        const m = res.data.data;
        setMatch(m);
        if (m.sport === 'Cricket' && Array.isArray(m.state?.innings)) {
          const cur = m.state.innings[m.state.innings.length - 1];
          if (cur) {
            setStriker(cur.striker || 'Batter 1');
            setNonStriker(cur.nonStriker || 'Batter 2');
            setBowler(cur.currentBowler || 'Bowler 1');
          }
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const syncOfflineQueue = async () => {
    const raw = localStorage.getItem(queueKey);
    const pending: any[] = raw ? JSON.parse(raw) : [];
    if (pending.length === 0) return;

    setBusy(true);
    const remaining: any[] = [];
    for (let i = 0; i < pending.length; i++) {
      try {
        const res = await api.post(`/matches/${id}/events`, pending[i]);
        if (res.data.success) setMatch(res.data.data);
      } catch {
        remaining.push(...pending.slice(i));
        break;
      }
    }
    localStorage.setItem(queueKey, JSON.stringify(remaining));
    setOfflineQueue(remaining);
    setBusy(false);
  };

  useEffect(() => {
    loadMatch();
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [id]);

  const sendEvent = async (payload: any) => {
    if (!navigator.onLine) {
      const next = [...offlineQueue, payload];
      localStorage.setItem(queueKey, JSON.stringify(next));
      setOfflineQueue(next);
      return;
    }

    setBusy(true);
    try {
      const res = await api.post(`/matches/${id}/events`, payload);
      if (res.data.success) {
        const m = res.data.data;
        setMatch(m);
        if (m.sport === 'Cricket' && Array.isArray(m.state?.innings)) {
          const cur = m.state.innings[m.state.innings.length - 1];
          if (cur) {
            setStriker(cur.striker);
            setNonStriker(cur.nonStriker);
            setBowler(cur.currentBowler);
          }
        }
      }
    } catch (err: any) {
      if (!err.response) {
        const next = [...offlineQueue, payload];
        localStorage.setItem(queueKey, JSON.stringify(next));
        setOfflineQueue(next);
      } else {
        alert(err.response?.data?.error?.message || 'Failed to record scoring event');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/matches/${id}/undo`);
      if (res.data.success) setMatch(res.data.data);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Nothing to undo');
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (status: string) => {
    setBusy(true);
    try {
      const res = await api.patch(`/matches/${id}/status`, { status });
      if (res.data.success) setMatch(res.data.data);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to update status');
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-xl font-black text-white">Authorised Scorer Access Required</h2>
        <p className="text-xs text-slate-400 mt-1">Please log in to score live matches.</p>
        <Link to="/login" className="mt-4 px-5 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs">
          Log In
        </Link>
      </div>
    );
  }

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Loading scorer...</div>;
  if (!match) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Match not found.</div>;

  const activeEvents = (match.events || []).filter((e: any) => !e.isReverted);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <div className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`/matches/${match.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4" /> Full Scorecard
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={busy}
              onClick={handleUndo}
              className="px-3 py-1.5 bg-amber-600/20 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Undo
            </button>
            {match.status !== 'LIVE' && match.status !== 'COMPLETED' && (
              <button
                disabled={busy}
                onClick={() => handleStatus('LIVE')}
                className="px-3 py-1.5 bg-emerald-500 text-slate-950 rounded-lg text-xs font-black flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" /> Start / Resume
              </button>
            )}
            {match.status === 'LIVE' && (
              <button
                disabled={busy}
                onClick={() => handleStatus('PAUSED')}
                className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            )}
            {match.status !== 'COMPLETED' && (
              <button
                disabled={busy}
                onClick={() => handleStatus('COMPLETED')}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> End Match
              </button>
            )}
          </div>
        </div>

        {/* Live Scoreboard Header */}
        {(!isOnline || offlineQueue.length > 0) && (
          <div className="bg-amber-950/50 border border-amber-500/40 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                {!isOnline
                  ? `Offline Mode: ${offlineQueue.length} event(s) queued locally`
                  : `${offlineQueue.length} offline event(s) ready to sync`}
              </span>
            </div>
            {isOnline && offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={syncOfflineQueue}
                className="px-3 py-1.5 bg-emerald-500 text-slate-950 font-black rounded-lg flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sync Now
              </button>
            )}
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400 mb-2">
            <span>{match.sport} • {match.format}</span>
            <span className="text-red-400 uppercase">{match.status}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950 rounded-xl p-3">
              <div className="text-xs text-slate-400 truncate">{match.team1Name}</div>
              <div className="text-xl font-black text-white mt-0.5">{match.team1ScoreDisplay}</div>
            </div>
            <div className="bg-slate-950 rounded-xl p-3">
              <div className="text-xs text-slate-400 truncate">{match.team2Name}</div>
              <div className="text-xl font-black text-amber-400 mt-0.5">{match.team2ScoreDisplay}</div>
            </div>
          </div>
          {match.resultSummary && <p className="text-xs text-blue-400 font-semibold mt-3">{match.resultSummary}</p>}
        </div>

        {/* CRICKET BALL-BY-BALL SCORING CONSOLE */}
        {match.sport === 'Cricket' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Striker</label>
                <input
                  type="text"
                  value={striker}
                  onChange={(e) => setStriker(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Non-Striker</label>
                <input
                  type="text"
                  value={nonStriker}
                  onChange={(e) => setNonStriker(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Bowler</label>
                <input
                  type="text"
                  value={bowler}
                  onChange={(e) => setBowler(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => sendEvent({ eventType: 'SET_PLAYERS', payload: { striker, nonStriker, bowler }, commentary: `Players updated: ${striker}, ${nonStriker} | Bowler: ${bowler}` })}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-lg text-slate-200"
              >
                Update Players
              </button>
              <button
                type="button"
                onClick={() => {
                  const tmp = striker;
                  setStriker(nonStriker);
                  setNonStriker(tmp);
                  sendEvent({ eventType: 'SET_PLAYERS', payload: { striker: nonStriker, nonStriker: tmp }, commentary: `Strike rotated to ${nonStriker}` });
                }}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-lg text-blue-300 flex items-center gap-1"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Strike
              </button>
              <button
                type="button"
                onClick={() => sendEvent({ eventType: 'START_INNINGS', payload: { inningsNumber: 2, striker: 'Batter 1', nonStriker: 'Batter 2', bowler: 'Bowler 1' }, commentary: '2nd Innings started!' })}
                className="px-3 py-1.5 bg-blue-600/20 text-blue-300 border border-blue-500/40 text-xs font-bold rounded-lg"
              >
                Start 2nd Innings
              </button>
            </div>

            {/* Quick-Tap Runs */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-2">Legal Deliveries (Runs)</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {[0, 1, 2, 3, 4, 6].map((runs) => (
                  <button
                    key={runs}
                    disabled={busy}
                    onClick={() =>
                      sendEvent({
                        eventType: 'BALL',
                        actorName: striker,
                        secondaryActorName: bowler,
                        value: runs,
                        payload: { runsOffBat: runs, striker, bowler },
                        commentary: `${bowler} to ${striker}: ${runs === 4 ? 'FOUR!' : runs === 6 ? 'SIX!' : runs === 0 ? 'Dot ball.' : `${runs} run(s).`}`,
                      })
                    }
                    className={`py-4 rounded-xl font-black text-lg transition-transform active:scale-95 ${
                      runs === 4
                        ? 'bg-blue-600 text-white'
                        : runs === 6
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    {runs}
                  </button>
                ))}
              </div>
            </div>

            {/* Extras & Wicket */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1, payload: { runsOffBat: 0, isWide: true, extraRuns: 1, striker, bowler }, commentary: `${bowler} bowls a Wide (+1).` })}
                className="py-3 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-xl font-black text-xs"
              >
                WIDE +1
              </button>
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1, payload: { runsOffBat: 0, isNoBall: true, extraRuns: 1, striker, bowler }, commentary: `${bowler} bowls a No Ball (+1).` })}
                className="py-3 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-xl font-black text-xs"
              >
                NB +1
              </button>
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1, payload: { runsOffBat: 1, isBye: true, striker, bowler }, commentary: `1 Bye taken.` })}
                className="py-3 bg-slate-800 text-slate-200 rounded-xl font-bold text-xs"
              >
                BYE +1
              </button>
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1, payload: { runsOffBat: 1, isLegBye: true, striker, bowler }, commentary: `1 Leg Bye taken.` })}
                className="py-3 bg-slate-800 text-slate-200 rounded-xl font-bold text-xs"
              >
                LB +1
              </button>
              <button
                disabled={busy}
                onClick={() => setShowWicketPanel(!showWicketPanel)}
                className="py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-black text-xs"
              >
                WICKET!
              </button>
            </div>

            {showWicketPanel && (
              <div className="bg-red-950/30 border border-red-800/50 rounded-xl p-4 space-y-3 text-xs">
                <div className="font-black text-red-300">Record Wicket ({striker} Out)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={wicketType}
                    onChange={(e) => setWicketType(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="Bowled">Bowled</option>
                    <option value="Caught">Caught</option>
                    <option value="LBW">LBW</option>
                    <option value="Run Out">Run Out</option>
                    <option value="Stumped">Stumped</option>
                  </select>
                  <input
                    type="text"
                    value={fielder}
                    onChange={(e) => setFielder(e.target.value)}
                    placeholder="Fielder (optional)"
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    value={nextBatter}
                    onChange={(e) => setNextBatter(e.target.value)}
                    placeholder="Next Batter Name"
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <button
                  disabled={busy}
                  onClick={() => {
                    sendEvent({
                      eventType: 'BALL',
                      actorName: striker,
                      secondaryActorName: bowler,
                      value: 0,
                      payload: {
                        runsOffBat: 0,
                        isWicket: true,
                        wicketType,
                        fielder,
                        dismissedBatter: striker,
                        nextBatter: nextBatter || 'New Batter',
                        striker,
                        bowler,
                      },
                      commentary: `WICKET! ${striker} is ${wicketType}${fielder ? ` (${fielder})` : ''} b ${bowler}!`,
                    });
                    setShowWicketPanel(false);
                    setFielder('');
                    setNextBatter('');
                  }}
                  className="px-4 py-2 bg-red-600 text-white font-black rounded-lg"
                >
                  Confirm Wicket
                </button>
              </div>
            )}
          </div>
        )}

        {/* MULTI-SPORT SCORING CONSOLE (Football, Badminton, Basketball, Volleyball, Tennis, Kabaddi) */}
        {match.sport !== 'Cricket' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Player / Scorer Name</label>
                <input
                  type="text"
                  value={actorName}
                  onChange={(e) => setActorName(e.target.value)}
                  placeholder="Optional player name"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              {match.sport === 'Football' && (
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Match Minute</label>
                  <input
                    type="text"
                    value={minuteInput}
                    onChange={(e) => setMinuteInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[match.team1Name, match.team2Name].map((team) => (
                <div key={team} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="font-black text-sm text-white truncate">{team}</div>
                  {match.sport === 'Football' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={busy}
                        onClick={() => sendEvent({ eventType: 'GOAL', teamName: team, actorName: actorName || team, value: 1, payload: { minute: minuteInput }, commentary: `${minuteInput}: GOAL for ${team}${actorName ? ` by ${actorName}` : ''}!` })}
                        className="py-2.5 bg-emerald-500 text-slate-950 font-black rounded-lg text-xs"
                      >
                        ⚽ GOAL
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => sendEvent({ eventType: 'YELLOW_CARD', teamName: team, actorName: actorName || team, value: 0, payload: { minute: minuteInput }, commentary: `${minuteInput}: Yellow Card (${team}${actorName ? ` - ${actorName}` : ''})` })}
                        className="py-2.5 bg-amber-500 text-slate-950 font-black rounded-lg text-xs"
                      >
                        🟨 YELLOW
                      </button>
                    </div>
                  )}

                  {(match.sport === 'Badminton' || match.sport === 'Volleyball' || match.sport === 'Tennis') && (
                    <button
                      disabled={busy}
                      onClick={() => sendEvent({ eventType: 'POINT', teamName: team, actorName: actorName || team, value: 1, commentary: `Point scored by ${team}!` })}
                      className="w-full py-3 bg-emerald-500 text-slate-950 font-black rounded-lg text-xs"
                    >
                      +1 POINT ({team})
                    </button>
                  )}

                  {match.sport === 'Basketball' && (
                    <div className="grid grid-cols-3 gap-2">
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'TWO_POINTER', teamName: team, actorName: actorName || team, value: 2, commentary: `2-Pointer for ${team}!` })} className="py-2.5 bg-emerald-500 text-slate-950 font-black rounded-lg text-xs">+2 PT</button>
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'THREE_POINTER', teamName: team, actorName: actorName || team, value: 3, commentary: `3-Pointer for ${team}!` })} className="py-2.5 bg-blue-600 text-white font-black rounded-lg text-xs">+3 PT</button>
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'FREE_THROW', teamName: team, actorName: actorName || team, value: 1, commentary: `Free Throw made by ${team}!` })} className="py-2.5 bg-slate-800 text-white font-bold rounded-lg text-xs">+1 FT</button>
                    </div>
                  )}

                  {match.sport === 'Kabaddi' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'RAID_POINT', teamName: team, actorName: actorName || team, value: 1, commentary: `Raid Point for ${team}!` })} className="py-2 bg-emerald-500 text-slate-950 font-black rounded-lg text-xs">Raid +1</button>
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'TACKLE_POINT', teamName: team, actorName: actorName || team, value: 1, commentary: `Tackle Point for ${team}!` })} className="py-2 bg-blue-600 text-white font-black rounded-lg text-xs">Tackle +1</button>
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'SUPER_RAID', teamName: team, actorName: actorName || team, value: 3, commentary: `SUPER RAID (+3) for ${team}!` })} className="py-2 bg-amber-500 text-slate-950 font-black rounded-lg text-xs">Super Raid +3</button>
                      <button disabled={busy} onClick={() => sendEvent({ eventType: 'ALL_OUT', teamName: team, actorName: actorName || team, value: 2, commentary: `ALL OUT (+2) scored by ${team}!` })} className="py-2 bg-red-600 text-white font-black rounded-lg text-xs">All Out +2</button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {(match.sport === 'Badminton' || match.sport === 'Volleyball' || match.sport === 'Tennis') && (
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'NEXT_SET', commentary: 'Started next set/game.' })}
                className="px-4 py-2 bg-blue-600/20 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold"
              >
                Start Next Set / Game
              </button>
            )}
            {match.sport === 'Basketball' && (
              <button
                disabled={busy}
                onClick={() => sendEvent({ eventType: 'NEXT_QUARTER', commentary: 'Advanced to next quarter.' })}
                className="px-4 py-2 bg-blue-600/20 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold"
              >
                Next Quarter
              </button>
            )}
          </div>
        )}

        {/* Recent Events Feed */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h3 className="font-black text-white text-sm mb-3">Live Commentary & Event Log</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {activeEvents.slice(0, 15).map((ev: any) => (
              <div key={ev.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs flex justify-between gap-2">
                <span className="text-slate-200">{ev.commentary}</span>
                <span className="text-slate-500 text-[10px]">#{ev.sequenceNo}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
