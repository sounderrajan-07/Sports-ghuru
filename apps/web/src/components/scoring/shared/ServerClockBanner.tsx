import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, AlertTriangle, Play, Pause, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { api } from '../../../lib/api.js';

interface Props {
  matchId: string;
  sport: string;
  readOnly?: boolean;
  badges?: {
    doOrDie?: boolean;
    bonusActive?: boolean;
    superTackleActive?: boolean;
  };
}

function fmtMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function fmtRaid(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped <= 5000) return `${(clamped / 1000).toFixed(1)}s`;
  return `${Math.ceil(clamped / 1000)}s`;
}

export const ServerClockBanner: React.FC<Props> = ({ matchId, sport, readOnly = false, badges }) => {
  const [bundle, setBundle] = useState<any>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [tickNow, setTickNow] = useState(Date.now());
  const [buzzerOn, setBuzzerOn] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const buzzedRef = useRef(false);

  const syncClocks = useCallback(async () => {
    try {
      const clientNowMs = Date.now();
      const res = await api.get(`/matches/${matchId}/clocks?clientNowMs=${clientNowMs}`);
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        setBundle(d);
        setOffsetMs(d.serverNowMs - Date.now());
        setErrMsg('');
      }
    } catch {
      /* keep last known server timestamps while offline */
    }
  }, [matchId]);

  useEffect(() => {
    void syncClocks();
    const poll = setInterval(() => void syncClocks(), 5000);
    const tick = setInterval(() => setTickNow(Date.now()), 100);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [syncClocks]);

  const sendAction = async (action: string, extra: Record<string, any> = {}) => {
    setErrMsg('');
    try {
      const res = await api.post(`/matches/${matchId}/clocks`, {
        action,
        clientNowMs: Date.now(),
        ...extra,
      });
      if (res.data?.success && res.data.data) {
        setBundle(res.data.data);
        setOffsetMs(res.data.data.serverNowMs - Date.now());
        if (action === 'START_RAID_CLOCK') buzzedRef.current = false;
      }
    } catch (err: any) {
      setErrMsg(err?.response?.data?.error?.message || 'Clock action blocked by server rule.');
    }
  };

  if (!bundle?.clocks) return null;

  const syncedNow = tickNow + offsetMs;
  const computeRem = (c: any) => {
    if (!c) return 0;
    if (!c.running) return Math.max(0, c.currentRemainingMs ?? c.remainingMsAtPause ?? 0);
    return c.endsAtMs ? Math.max(0, c.endsAtMs - syncedNow) : Math.max(0, c.currentRemainingMs ?? 0);
  };

  const matchRem = computeRem(bundle.clocks.match);
  const raidRem = computeRem(bundle.clocks.raid);
  const toRem = computeRem(bundle.clocks.timeout);
  const htRem = computeRem(bundle.clocks.halftime);
  const raidRunning = Boolean(bundle.clocks.raid?.running);

  // Subtle buzzer/vibration on scorer device when raid hits 0.0s
  if (!readOnly && raidRunning && raidRem <= 0 && !buzzedRef.current) {
    buzzedRef.current = true;
    if (buzzerOn && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([200, 100, 200]);
    }
  }

  const raidTone =
    raidRem <= 5000
      ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse'
      : raidRem <= 10000
      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300';

  const isKabaddi = sport.toLowerCase() === 'kabaddi';

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Server-authoritative Match Clock */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 font-black tabular-nums text-white inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span>Match {fmtMmSs(matchRem)}</span>
          </div>

          {/* Kabaddi Raid Clock (30.0s w/ tenths under 5s) */}
          {isKabaddi && (
            <div className={`px-3 py-1.5 rounded-xl border font-black tabular-nums inline-flex items-center gap-1.5 ${raidTone}`}>
              <Timer className="w-4 h-4" />
              <span>Raid {fmtRaid(raidRem)}</span>
            </div>
          )}

          {bundle.clocks.timeout?.running && (
            <div className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-500 text-amber-200 font-black tabular-nums">
              Timeout {fmtMmSs(toRem)}
            </div>
          )}
          {bundle.clocks.halftime?.running && (
            <div className="px-2.5 py-1 rounded-xl bg-blue-500/20 border border-blue-500 text-blue-200 font-black tabular-nums">
              Half-Time {fmtMmSs(htRem)}
            </div>
          )}
          {bundle.lastRaidInProgress && (
            <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-black uppercase text-[10px]">
              Last Raid
            </span>
          )}
        </div>

        {/* Live Kabaddi Status Indicators */}
        {isKabaddi && (
          <div className="flex flex-wrap items-center gap-1.5">
            {badges?.doOrDie && (
              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black text-[10px]">
                DO-OR-DIE
              </span>
            )}
            {badges?.bonusActive && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-[10px]">
                BONUS ON
              </span>
            )}
            {badges?.superTackleActive && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-[10px]">
                SUPER TACKLE
              </span>
            )}
          </div>
        )}
      </div>

      {/* Scorer Controls */}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
          <button
            type="button"
            onClick={() => void sendAction(bundle.clocks.match.running ? 'PAUSE_MATCH_CLOCK' : 'START_MATCH_CLOCK')}
            className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold inline-flex items-center gap-1"
          >
            {bundle.clocks.match.running ? <><Pause className="w-3.5 h-3.5" /> Pause Match</> : <><Play className="w-3.5 h-3.5" /> Start Match</>}
          </button>

          {isKabaddi && (
            <>
              <button
                type="button"
                onClick={() => void sendAction(raidRunning ? 'STOP_RAID_CLOCK' : 'START_RAID_CLOCK')}
                className={`min-h-[38px] px-3 rounded-xl font-black inline-flex items-center gap-1 ${
                  raidRunning ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {raidRunning ? 'Stop Raid' : 'Start 30s Raid'}
              </button>
              <button
                type="button"
                onClick={() => void sendAction(bundle.clocks.timeout?.running ? 'STOP_TIMEOUT_CLOCK' : 'START_TIMEOUT_CLOCK')}
                className="min-h-[38px] px-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold"
              >
                {bundle.clocks.timeout?.running ? 'End Timeout' : '90s Timeout'}
              </button>
              <button
                type="button"
                onClick={() => void sendAction(bundle.clocks.halftime?.running ? 'STOP_HALFTIME_CLOCK' : 'START_HALFTIME_CLOCK')}
                className="min-h-[38px] px-3 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-200 font-bold"
              >
                {bundle.clocks.halftime?.running ? 'End Half-Time' : 'Half-Time'}
              </button>
              <button
                type="button"
                onClick={() => setBuzzerOn((b) => !b)}
                aria-label="Toggle buzzer"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-800 text-slate-300 inline-flex items-center justify-center"
              >
                {buzzerOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void syncClocks()}
            aria-label="Sync server clocks"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-800 text-slate-300 inline-flex items-center justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {bundle.driftWarning && (
        <p className="text-[11px] text-amber-300 font-bold flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Device clock drift detected ({Math.round(bundle.driftMs / 1000)}s) — displaying server-authoritative time.
        </p>
      )}
      {errMsg && (
        <p className="text-[11px] text-rose-300 font-bold flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {errMsg}
        </p>
      )}
    </div>
  );
};
