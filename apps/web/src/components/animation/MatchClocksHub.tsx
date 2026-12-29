import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { RECORD_TIMINGS } from '../../lib/proto3Data.js';

type ClockMode = 'kabaddi' | 'football' | 'athletics' | 'basketball' | 'chess' | 'cricket' | 'tennis' | 'records';

function playTone(enabled: boolean, kind: 'beep' | 'buzzer' | 'whistle' | 'gun') {
  if (!enabled) return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (kind === 'beep') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.15);
    } else if (kind === 'buzzer') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now); osc.stop(now + 0.52);
    } else if (kind === 'whistle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.linearRampToValueAtTime(2700, now + 0.15);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.36);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.15);
    }
  } catch {}
}

function fmtMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const MatchClocksHub: React.FC = () => {
  const [mode, setMode] = useState<ClockMode>('kabaddi');
  const [soundOn, setSoundOn] = useState(false);

  // Kabaddi 30s raid clock
  const [kabSec, setKabSec] = useState(30);
  const [kabRun, setKabRun] = useState(false);
  const [kabEmpty, setKabEmpty] = useState(0);

  // Football clock
  const [footSec, setFootSec] = useState(0);
  const [footRun, setFootRun] = useState(false);
  const [footHalf, setFootHalf] = useState<'1H' | '2H'>('1H');

  // Athletics stopwatch + ghost chase
  const [athMs, setAthMs] = useState(0);
  const [athRun, setAthRun] = useState(false);
  const [athTarget, setAthTarget] = useState<{ label: string; sec: number }>({ label: 'WR 9.58 • Bolt', sec: 9.58 });
  const [athSplits, setAthSplits] = useState<number[]>([]);

  // Basketball 24s / 14s shot clock
  const [shotSec, setShotSec] = useState(24);
  const [shotMax, setShotMax] = useState(24);
  const [shotRun, setShotRun] = useState(false);

  // Chess dual clock
  const [chessTurn, setChessTurn] = useState<0 | 1 | null>(null);
  const [chessTime, setChessTime] = useState<[number, number]>([180, 180]);

  // Cricket chase calculator
  const [criRuns, setCriRuns] = useState(142);
  const [criTarget, setCriTarget] = useState(180);
  const [criBalls, setCriBalls] = useState(96);

  // Tennis serve clock
  const [tenSec, setTenSec] = useState(25);
  const [tenRun, setTenRun] = useState(false);

  // Records tab
  const [recTab, setRecTab] = useState<'world' | 'india' | 'swimming'>('world');

  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    tickRef.current = window.setInterval(() => {
      if (kabRun) {
        setKabSec((prev) => {
          const next = Math.max(0, prev - 0.1);
          if (Math.ceil(prev) !== Math.ceil(next) && next <= 5 && next > 0) playTone(soundOn, 'beep');
          if (next === 0) { setKabRun(false); playTone(soundOn, 'buzzer'); }
          return Number(next.toFixed(1));
        });
      }
      if (footRun) {
        setFootSec((prev) => prev + 1);
      }
      if (athRun) {
        setAthMs((prev) => prev + 100);
      }
      if (shotRun) {
        setShotSec((prev) => {
          const next = Math.max(0, prev - 0.1);
          if (next === 0) { setShotRun(false); playTone(soundOn, 'buzzer'); }
          return Number(next.toFixed(1));
        });
      }
      if (chessTurn !== null) {
        setChessTime((prev) => {
          const copy: [number, number] = [prev[0], prev[1]];
          copy[chessTurn] = Math.max(0, copy[chessTurn] - 0.1);
          if (copy[chessTurn] === 0) { setChessTurn(null); playTone(soundOn, 'buzzer'); }
          return copy;
        });
      }
      if (tenRun) {
        setTenSec((prev) => {
          const next = Math.max(0, prev - 0.1);
          if (next === 0) { setTenRun(false); playTone(soundOn, 'beep'); }
          return Number(next.toFixed(1));
        });
      }
    }, 100);
    return () => { if (tickRef.current) window.clearInterval(tickRef.current); };
  }, [kabRun, footRun, athRun, shotRun, chessTurn, tenRun, soundOn]);

  const need = Math.max(0, criTarget - criRuns);
  const ballsLeft = Math.max(1, 120 - criBalls);
  const rrr = ((need / ballsLeft) * 6).toFixed(2);
  const crr = criBalls > 0 ? ((criRuns / criBalls) * 6).toFixed(2) : '0.00';
  const winPct = Math.min(98, Math.max(4, Math.round(50 + (Number(crr) - Number(rrr)) * 9)));

  const modes: Array<{ key: ClockMode; label: string }> = [
    { key: 'kabaddi', label: 'Kabaddi' },
    { key: 'football', label: 'Football' },
    { key: 'athletics', label: 'Athletics' },
    { key: 'basketball', label: 'Shot 24s' },
    { key: 'chess', label: 'Chess' },
    { key: 'cricket', label: 'Chase' },
    { key: 'tennis', label: 'Serve' },
    { key: 'records', label: 'Records' },
  ];

  const shotPct = Math.max(0, Math.min(1, shotSec / shotMax));
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold uppercase text-xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
            Match Clocks &amp; Records
          </h2>
          <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">Live timers + world / India / swimming records</p>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          className="px-2.5 py-1.5 rounded-xl bg-[#081634] border border-sky-200/30 text-white text-xs font-bold inline-flex items-center gap-1"
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#00e5a0]" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
          {soundOn ? 'SFX On' : 'SFX Off'}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {modes.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMode(m.key)}
            className={`min-h-[34px] rounded-xl text-[11px] font-extrabold uppercase border transition ${
              mode === m.key
                ? 'bg-[#ffd60a] text-[#07122b] border-[#ffec9e]'
                : 'bg-[#081634]/80 text-[#a9bce0] border-sky-200/25'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Kabaddi 30s Raid */}
      {mode === 'kabaddi' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-amber-400/40 p-5 text-center space-y-3">
          <div className={`text-xs font-black uppercase inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${
            kabEmpty >= 2 ? 'bg-red-500/20 border border-red-400/60 text-red-200 animate-pulse' : 'text-amber-300'
          }`}>
            {kabEmpty >= 2 ? 'DO-OR-DIE RAID' : `Raider Clock • Empty: ${kabEmpty}/2`}
          </div>
          <div
            className={`font-bold text-7xl tabular-nums leading-none ${kabSec <= 5 ? 'text-[#ff5a2e]' : 'text-[#ffd60a]'}`}
            style={{ fontFamily: 'var(--sgp-display)' }}
          >
            {kabSec.toFixed(1)}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setKabRun((v) => !v); playTone(soundOn, 'whistle'); }} className="py-2.5 rounded-xl bg-[#00e5a0] text-[#07122b] font-black text-xs inline-flex items-center justify-center gap-1">
              {kabRun ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {kabRun ? 'Pause' : 'Start'}
            </button>
            <button type="button" onClick={() => setKabEmpty((v) => (v + 1) % 3)} className="py-2.5 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-200 font-black text-xs">
              Empty Raid
            </button>
            <button type="button" onClick={() => { setKabRun(false); setKabSec(30); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs inline-flex items-center justify-center gap-1">
              <RotateCcw className="w-3.5 h-3.5" /> 30s
            </button>
          </div>
        </div>
      )}

      {/* Football Clock */}
      {mode === 'football' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-emerald-400/40 p-5 text-center space-y-3">
          <div className="text-xs font-black uppercase text-emerald-300">{footHalf === '1H' ? 'First Half' : 'Second Half'}</div>
          <div className="font-bold text-6xl tabular-nums text-white" style={{ fontFamily: 'var(--sgp-display)' }}>
            {fmtMS(footSec)}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setFootRun((v) => !v); playTone(soundOn, 'whistle'); }} className="py-2.5 rounded-xl bg-[#00e5a0] text-[#07122b] font-black text-xs">
              {footRun ? 'Pause' : 'Kick-off'}
            </button>
            <button type="button" onClick={() => { setFootHalf((h) => (h === '1H' ? '2H' : '1H')); setFootSec((h) => (h < 2700 ? 2700 : 0)); }} className="py-2.5 rounded-xl bg-sky-500/25 border border-sky-400/40 text-sky-200 font-black text-xs">
              Switch Half
            </button>
            <button type="button" onClick={() => { setFootRun(false); setFootSec(0); setFootHalf('1H'); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs">
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Athletics Stopwatch + Record Ghost */}
      {mode === 'athletics' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-yellow-400/40 p-5 text-center space-y-3">
          <div className="text-xs font-black uppercase text-amber-300">Target: {athTarget.label}</div>
          <div className="font-bold text-6xl tabular-nums text-[#ffd60a]" style={{ fontFamily: 'var(--sgp-display)' }}>
            {(athMs / 1000).toFixed(2)}s
          </div>
          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.min(100, (athMs / 1000 / Math.max(1, athTarget.sec)) * 100)}%`,
                background: 'linear-gradient(90deg, #00e5a0, #ffd60a, #ff5a2e)',
              }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setAthRun((v) => !v); playTone(soundOn, 'gun'); }} className="py-2.5 rounded-xl bg-[#ffd60a] text-[#07122b] font-black text-xs">
              {athRun ? 'Stop' : 'Go!'}
            </button>
            <button type="button" onClick={() => setAthSplits((s) => [...s.slice(-3), Number((athMs / 1000).toFixed(2))])} className="py-2.5 rounded-xl bg-sky-500/25 border border-sky-400/40 text-sky-200 font-black text-xs">
              Split
            </button>
            <button type="button" onClick={() => { setAthRun(false); setAthMs(0); setAthSplits([]); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs">
              Reset
            </button>
          </div>
          {athSplits.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-bold text-emerald-300">
              {athSplits.map((sp, i) => <span key={i} className="px-2 py-0.5 rounded bg-black/30">L{i + 1}: {sp}s</span>)}
            </div>
          )}
        </div>
      )}

      {/* Basketball 24s / 14s Shot Clock Ring */}
      {mode === 'basketball' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-orange-400/40 p-5 flex flex-col items-center gap-3">
          <div className="relative w-32 h-32 grid place-items-center">
            <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90 w-full h-full">
              <circle cx="60" cy="60" r={ringR} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
              <circle
                cx="60" cy="60" r={ringR} fill="none"
                stroke={shotSec <= 5 ? '#ff5a2e' : '#ff8a00'} strokeWidth="10" strokeLinecap="round"
                strokeDasharray={ringC} strokeDashoffset={ringC * (1 - shotPct)}
              />
            </svg>
            <span className="font-bold text-4xl tabular-nums text-white" style={{ fontFamily: 'var(--sgp-display)' }}>
              {shotSec.toFixed(1)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 w-full">
            <button type="button" onClick={() => setShotRun((v) => !v)} className="py-2.5 rounded-xl bg-[#ff8a00] text-[#07122b] font-black text-xs">{shotRun ? 'Pause' : 'Start'}</button>
            <button type="button" onClick={() => { setShotMax(24); setShotSec(24); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs">Reset 24</button>
            <button type="button" onClick={() => { setShotMax(14); setShotSec(14); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs">Reset 14</button>
          </div>
        </div>
      )}

      {/* Chess Dual Clock */}
      {mode === 'chess' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-slate-400/40 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setChessTurn(idx === 0 ? 1 : 0)}
                className={`p-4 rounded-2xl border-2 text-center transition ${chessTurn === idx ? 'bg-[#ffd60a] text-[#07122b] border-white' : 'bg-[#07122b] text-white border-slate-700'}`}
              >
                <div className="text-[10px] font-black uppercase">{idx === 0 ? 'White' : 'Black'}</div>
                <div className="font-bold text-3xl tabular-nums mt-1" style={{ fontFamily: 'var(--sgp-display)' }}>
                  {fmtMS(chessTime[idx as 0 | 1])}
                </div>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setChessTurn(null); setChessTime([180, 180]); }} className="py-2 rounded-xl bg-slate-800 text-white font-bold text-xs">3+0 Blitz</button>
            <button type="button" onClick={() => { setChessTurn(null); setChessTime([600, 600]); }} className="py-2 rounded-xl bg-slate-800 text-white font-bold text-xs">10+0 Rapid</button>
            <button type="button" onClick={() => setChessTurn(null)} className="py-2 rounded-xl bg-amber-500/25 text-amber-200 font-bold text-xs">Pause</button>
          </div>
        </div>
      )}

      {/* Cricket Chase Calculator */}
      {mode === 'cricket' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-emerald-400/40 p-4 space-y-3 text-center">
          <div className="font-bold text-2xl text-white" style={{ fontFamily: 'var(--sgp-display)' }}>
            Need <span className="text-[#ffd60a]">{need}</span> off <span className="text-[#00e5a0]">{ballsLeft}</span> balls
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-bold">
            <div className="rounded-xl bg-black/30 p-2"><div className="text-slate-400">CRR</div><div className="text-white text-base tabular-nums">{crr}</div></div>
            <div className="rounded-xl bg-black/30 p-2"><div className="text-slate-400">RRR</div><div className="text-amber-300 text-base tabular-nums">{rrr}</div></div>
            <div className="rounded-xl bg-black/30 p-2"><div className="text-slate-400">Win %</div><div className="text-[#00e5a0] text-base tabular-nums">{winPct}%</div></div>
          </div>
          <div className="w-full h-3 rounded-full bg-[#ff5a2e]/70 overflow-hidden">
            <div className="h-full bg-[#00e5a0] transition-all" style={{ width: `${winPct}%` }} />
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {[0, 1, 4, 6].map((r) => (
              <button key={r} type="button" onClick={() => { setCriRuns((x) => Math.min(criTarget + 6, x + r)); setCriBalls((b) => Math.min(119, b + 1)); }} className="px-3.5 py-2 rounded-xl bg-[#00e5a0] text-[#07122b] font-black text-xs">
                +{r}
              </button>
            ))}
            <button type="button" onClick={() => { setCriRuns(142); setCriTarget(180); setCriBalls(96); }} className="px-3 py-2 rounded-xl bg-slate-800 text-white font-black text-xs">
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Tennis Serve Clock */}
      {mode === 'tennis' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-lime-400/40 p-5 text-center space-y-3">
          <div className="text-xs font-black uppercase text-lime-300">Serve Clock (25s)</div>
          <div className="font-bold text-6xl tabular-nums text-lime-300" style={{ fontFamily: 'var(--sgp-display)' }}>
            {tenSec.toFixed(1)}s
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setTenRun((v) => !v)} className="py-2.5 rounded-xl bg-lime-400 text-[#07122b] font-black text-xs">{tenRun ? 'Pause' : 'Start'}</button>
            <button type="button" onClick={() => { setTenRun(false); setTenSec(25); }} className="py-2.5 rounded-xl bg-slate-800 text-white font-black text-xs">Reset 25s</button>
          </div>
        </div>
      )}

      {/* Record Timings Board */}
      {mode === 'records' && (
        <div className="rounded-2xl bg-[#081634]/90 border border-sky-200/25 p-3 space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {(['world', 'india', 'swimming'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setRecTab(t)}
                className={`py-1.5 rounded-lg text-[11px] font-black uppercase border ${recTab === t ? 'bg-[#ffd60a] text-[#07122b] border-[#ffec9e]' : 'bg-[#07122b] text-slate-300 border-slate-700'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="max-h-56 overflow-y-auto space-y-1.5">
            {RECORD_TIMINGS[recTab].map((r) => (
              <div key={`${recTab}-${r.event}`} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#07122b]/90 border border-white/10 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-black text-white">{r.event}</div>
                  <div className="text-[10.5px] text-[#a9bce0] truncate">{r.holder}</div>
                </div>
                <div className="font-bold text-[#ffd60a] tabular-nums shrink-0" style={{ fontFamily: 'var(--sgp-display)' }}>{r.time}</div>
                {r.chase && (
                  <button
                    type="button"
                    onClick={() => {
                      setAthTarget({ label: r.label || r.event, sec: r.chase! });
                      setAthMs(0);
                      setAthSplits([]);
                      setMode('athletics');
                    }}
                    className="px-2 py-1 rounded-lg bg-[#00e5a0] text-[#07122b] font-black text-[10px] shrink-0"
                  >
                    Chase
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MatchClocksHub;
