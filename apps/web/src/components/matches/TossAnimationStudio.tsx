import React, { useMemo, useState } from 'react';
import { CheckCircle2, Coins, Lock, RotateCw, ShieldCheck, Sparkles } from 'lucide-react';
import { tossOptionsForSport, tossDecisionLabel } from '../../lib/toss.js';

interface Props {
  sport: string;
  team1Name: string;
  team2Name: string;
  team1Short?: string;
  team2Short?: string;
  tossWinner: string;
  tossDecision: string;
  onChangeWinner: (winnerValue: string) => void;
  onChangeDecision: (decision: string) => void;
  useTeamSideTokens?: boolean;
  initialLockedWinner?: string | null;
}

function playCoinPing(type: 'flip' | 'land') {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type === 'flip' ? 'triangle' : 'sine';
    const now = ctx.currentTime;
    if (type === 'flip') {
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(2200, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } else {
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.31);
    }
  } catch {
    // Audio playback optional if blocked by browser autoplay policy
  }
}

function getCryptoFairOutcome(): 'CROWN' | 'SHIELD' {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return (arr[0] & 1) === 0 ? 'CROWN' : 'SHIELD';
  }
  return Math.random() < 0.5 ? 'CROWN' : 'SHIELD';
}

const CoinCrownFaceSVG: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-md">
    <defs>
      <radialGradient id="sgGoldRim" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#f59e0b" />
        <stop offset="85%" stopColor="#b45309" />
        <stop offset="100%" stopColor="#78350f" />
      </radialGradient>
      <radialGradient id="sgGoldCore" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="60%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </radialGradient>
      <path id="sgTopArcC" d="M 22,60 A 38,38 0 1,1 98,60" />
      <path id="sgBotArcC" d="M 96,64 A 36,36 0 1,1 24,64" />
    </defs>
    {/* Minted Metallic Base */}
    <circle cx="60" cy="60" r="58" fill="url(#sgGoldRim)" />
    {/* 36 Reeded Rim Notches */}
    {Array.from({ length: 36 }).map((_, i) => (
      <line
        key={i}
        x1="60"
        y1="2"
        x2="60"
        y2="6"
        stroke="#fef9c3"
        strokeOpacity="0.65"
        strokeWidth="1.5"
        transform={`rotate(${i * 10} 60 60)`}
      />
    ))}
    <circle cx="60" cy="60" r="51" fill="url(#sgGoldCore)" stroke="#78350f" strokeWidth="1.5" />
    <circle cx="60" cy="60" r="46" fill="none" stroke="#fef08a" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="2 3" />

    {/* Curved Engraved Rim Text */}
    <text fill="#451a03" fontSize="6.8" fontWeight="900" letterSpacing="1.4" textAnchor="middle">
      <textPath href="#sgTopArcC" startOffset="50%">
        SPORTS GHURU
      </textPath>
    </text>
    <text fill="#451a03" fontSize="6.8" fontWeight="900" letterSpacing="1.6" textAnchor="middle">
      <textPath href="#sgBotArcC" startOffset="50%">
        KING • HEADS
      </textPath>
    </text>

    {/* Engraved Sovereign Crown Emblem */}
    <g transform="translate(34, 37) scale(1.08)">
      <path
        d="M5 31 L2 11 L15 20 L24 4 L33 20 L46 11 L43 31 Z"
        fill="#451a03"
        stroke="#fef3c7"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <rect x="5" y="34" width="38" height="5" rx="2" fill="#451a03" stroke="#fef3c7" strokeWidth="1" />
      <circle cx="24" cy="4" r="2.6" fill="#fef08a" />
      <circle cx="2" cy="11" r="2.2" fill="#fef08a" />
      <circle cx="46" cy="11" r="2.2" fill="#fef08a" />
    </g>
  </svg>
);

const CoinShieldFaceSVG: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-md">
    <defs>
      <radialGradient id="sgSilverOuter" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </radialGradient>
      <radialGradient id="sgSilverCore" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="55%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </radialGradient>
      <path id="sgTopArcS" d="M 22,60 A 38,38 0 1,1 98,60" />
      <path id="sgBotArcS" d="M 96,64 A 36,36 0 1,1 24,64" />
    </defs>
    {/* Bi-Metallic Gold/Silver Base */}
    <circle cx="60" cy="60" r="58" fill="url(#sgSilverOuter)" />
    {Array.from({ length: 36 }).map((_, i) => (
      <line
        key={i}
        x1="60"
        y1="2"
        x2="60"
        y2="6"
        stroke="#fef9c3"
        strokeOpacity="0.65"
        strokeWidth="1.5"
        transform={`rotate(${i * 10} 60 60)`}
      />
    ))}
    <circle cx="60" cy="60" r="46" fill="url(#sgSilverCore)" stroke="#334155" strokeWidth="1.5" />
    <circle cx="60" cy="60" r="42" fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="2 3" />

    <text fill="#1e293b" fontSize="6.6" fontWeight="900" letterSpacing="1.4" textAnchor="middle">
      <textPath href="#sgTopArcS" startOffset="50%">
        FAIR PLAY
      </textPath>
    </text>
    <text fill="#1e293b" fontSize="6.6" fontWeight="900" letterSpacing="1.5" textAnchor="middle">
      <textPath href="#sgBotArcS" startOffset="50%">
        SHIELD • TAILS
      </textPath>
    </text>

    {/* Engraved Victory Shield & Crossed Emblem */}
    <g transform="translate(38, 35)">
      <path
        d="M22 3 L40 10 V24 C40 36 31 44 22 48 C13 44 4 36 4 24 V10 Z"
        fill="#0f172a"
        stroke="#f59e0b"
        strokeWidth="2"
      />
      <path
        d="M22 14 L24.8 20.4 L31.6 21.1 L26.4 25.6 L28 32.3 L22 28.7 L16 32.3 L17.6 25.6 L12.4 21.1 L19.2 20.4 Z"
        fill="#fbbf24"
      />
    </g>
  </svg>
);

export const TossAnimationStudio: React.FC<Props> = ({
  sport,
  team1Name,
  team2Name,
  team1Short,
  team2Short,
  tossWinner,
  tossDecision,
  onChangeWinner,
  onChangeDecision,
  useTeamSideTokens = false,
  initialLockedWinner = null,
}) => {
  const [tossMode, setTossMode] = useState<'DIGITAL' | 'PHYSICAL'>('DIGITAL');
  const [callingTeam, setCallingTeam] = useState<'TEAM1' | 'TEAM2'>('TEAM2');
  const [coinCall, setCoinCall] = useState<'CROWN' | 'SHIELD'>('CROWN');
  const [isFlipping, setIsFlipping] = useState(false);
  const [flipDegX, setFlipDegX] = useState(0);
  const [heightLift, setHeightLift] = useState(0);
  const [lockedResult, setLockedResult] = useState<{
    outcome: 'CROWN' | 'SHIELD';
    winnerName: string;
    auditCode: string;
  } | null>(() =>
    initialLockedWinner
      ? {
          outcome: 'CROWN',
          winnerName: initialLockedWinner,
          auditCode: 'TOSS-SAVED',
        }
      : null
  );

  const t1Label = team1Short || team1Name || 'Team 1';
  const t2Label = team2Short || team2Name || 'Team 2';
  const t1Val = useTeamSideTokens ? 'TEAM1' : team1Name;
  const t2Val = useTeamSideTokens ? 'TEAM2' : team2Name;

  const isCricket = sport === 'Cricket';
  // Canonical per-sport decision values (labels shown to the user).
  const tossOptions = tossOptionsForSport(sport);
  const dec1 = tossOptions[0].value;
  const dec2 = tossOptions[1].value;

  const resolvedWinnerName =
    tossWinner === 'TEAM1' || tossWinner === team1Name
      ? team1Name || 'Team 1'
      : tossWinner === 'TEAM2' || tossWinner === team2Name
      ? team2Name || 'Team 2'
      : '';

  const auditTag = useMemo(
    () => `SG-${Math.floor(1000 + Math.random() * 9000)}`,
    [lockedResult?.outcome, team1Name, team2Name]
  );

  const flipCoin = () => {
    if (isFlipping || lockedResult) return;
    setIsFlipping(true);
    playCoinPing('flip');

    const outcome = getCryptoFairOutcome();
    // Target angle: multiples of 360 = CROWN (front face), odd multiples of 180 = SHIELD (back face)
    // Smooth end-over-end vertical spin (9 or 9.5 full rotations = 3240 or 3420 deg)
    setFlipDegX((prev) => {
      const nextBase = Math.ceil(prev / 360) * 360 + 2880; // 8 full 360deg spins
      return outcome === 'CROWN' ? nextBase : nextBase + 180;
    });
    setHeightLift(-74);

    setTimeout(() => {
      setHeightLift(0);
    }, 680);

    setTimeout(() => {
      playCoinPing('land');
      const callerWon = outcome === coinCall;
      const winningSide = callerWon ? callingTeam : callingTeam === 'TEAM1' ? 'TEAM2' : 'TEAM1';
      const winningVal = winningSide === 'TEAM1' ? t1Val : t2Val;
      const winningDisplay = winningSide === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2';

      onChangeWinner(winningVal);
      if (!tossDecision) onChangeDecision(dec1);
      setLockedResult({
        outcome,
        winnerName: winningDisplay,
        auditCode: `TOSS-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      });
      setIsFlipping(false);
    }, 1520);
  };

  const decisionLower = (tossDecision || '').toLowerCase();
  const team1BatsFirst =
    resolvedWinnerName === team1Name
      ? !decisionLower.includes('bowl') && !decisionLower.includes('field') && !decisionLower.includes('defend')
      : decisionLower.includes('bowl') || decisionLower.includes('field') || decisionLower.includes('defend');

  return (
    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
      {/* Mode Switch Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-white flex items-center gap-1.5 text-sm">
          <Coins className="w-4 h-4 text-amber-400" />
          Official Coin Toss
        </div>
        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl p-1">
          <button
            type="button"
            disabled={isFlipping || Boolean(lockedResult)}
            onClick={() => setTossMode('DIGITAL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-black transition ${
              tossMode === 'DIGITAL' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
            } disabled:opacity-60`}
          >
            Digital Fair Toss
          </button>
          <button
            type="button"
            disabled={isFlipping || Boolean(lockedResult)}
            onClick={() => setTossMode('PHYSICAL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-black transition ${
              tossMode === 'PHYSICAL' ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white'
            } disabled:opacity-60`}
          >
            Physical Ground Toss
          </button>
        </div>
      </div>

      {tossMode === 'DIGITAL' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-gradient-to-br from-slate-900/95 via-slate-900 to-amber-950/20 border border-slate-800 rounded-2xl p-4 relative overflow-hidden">
          {/* True 3D Two-Sided SVG Metallic Coin */}
          <div className="md:col-span-5 flex flex-col items-center justify-center pt-5 pb-2 min-h-[168px]">
            <div style={{ perspective: '950px' }} className="relative flex flex-col items-center">
              {lockedResult && !isFlipping && (
                <span className="animate-shockwave-ring absolute inset-0 rounded-full border-2 border-amber-300 pointer-events-none" />
              )}

              {/* Arc Container (Handles Vertical Air Toss) */}
              <div
                style={{
                  transform: `translateY(${heightLift}px) scale(${heightLift < 0 ? 1.22 : 1})`,
                  transition: 'transform 0.68s cubic-bezier(0.25, 0.85, 0.35, 1)',
                }}
              >
                {/* 3D Spin Container (Handles End-Over-End Rotation showing real front & back) */}
                <div
                  style={{
                    transform: `rotateX(${flipDegX}deg)`,
                    transition: 'transform 1.5s cubic-bezier(0.18, 0.89, 0.32, 1.05)',
                    transformStyle: 'preserve-3d',
                  }}
                  className="w-28 h-28 relative rounded-full shadow-[0_0_32px_rgba(251,191,36,0.35)]"
                >
                  {/* Front: KING CROWN (0 deg) */}
                  <div
                    style={{ backfaceVisibility: 'hidden', transform: 'translateZ(2px)' }}
                    className="absolute inset-0"
                  >
                    <CoinCrownFaceSVG />
                  </div>

                  {/* Coin Golden Edge Thickness illusion */}
                  <div
                    style={{ transform: 'rotateX(90deg)', backfaceVisibility: 'hidden' }}
                    className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-2 bg-amber-300 rounded-full"
                  />

                  {/* Back: VICTORY SHIELD (180 deg) */}
                  <div
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg) translateZ(2px)' }}
                    className="absolute inset-0"
                  >
                    <CoinShieldFaceSVG />
                  </div>
                </div>
              </div>

              {/* Dynamic Pitch Ground Shadow */}
              <div
                style={{
                  transition: 'all 0.68s ease',
                  width: heightLift < 0 ? '42px' : '92px',
                  opacity: heightLift < 0 ? 0.3 : 0.85,
                }}
                className="mt-3 h-2.5 rounded-full bg-black/80 blur-[3px]"
              />
            </div>

            <div className="mt-2 text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
              {isFlipping ? (
                <span>Tossing Fair Coin...</span>
              ) : lockedResult ? (
                <>
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>
                    {lockedResult.outcome === 'CROWN' ? 'KING CROWN (Heads)' : 'VICTORY SHIELD (Tails)'}
                  </span>
                </>
              ) : (
                <span>Crypto Fair Coin Ready</span>
              )}
            </div>
          </div>

          {/* Caller Selection & Fair Lock */}
          <div className="md:col-span-7 space-y-3">
            <div>
              <label className="block text-xs uppercase text-slate-400 font-bold mb-1.5">
                1. Calling Captain ({team1Name} vs {team2Name})
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={isFlipping || Boolean(lockedResult)}
                  onClick={() => setCallingTeam('TEAM1')}
                  title={team1Name}
                  className={`flex-1 min-w-0 py-2 px-2.5 rounded-xl font-black border truncate disabled:opacity-60 ${
                    callingTeam === 'TEAM1' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {team1Name || 'Team 1'}
                </button>
                <button
                  type="button"
                  disabled={isFlipping || Boolean(lockedResult)}
                  onClick={() => setCallingTeam('TEAM2')}
                  title={team2Name}
                  className={`flex-1 min-w-0 py-2 px-2.5 rounded-xl font-black border truncate disabled:opacity-60 ${
                    callingTeam === 'TEAM2' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {team2Name || 'Team 2'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase text-slate-400 font-bold mb-1.5">
                2. Select Coin Face Call
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isFlipping || Boolean(lockedResult)}
                  onClick={() => setCoinCall('CROWN')}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-black transition disabled:opacity-60 ${
                    coinCall === 'CROWN' ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-950 text-slate-200 border-slate-700'
                  }`}
                >
                  <span className="w-7 h-7 shrink-0"><CoinCrownFaceSVG /></span>
                  <div className="text-left leading-tight">
                    <div>KING CROWN</div>
                    <div className="text-xs opacity-75">Front (Heads)</div>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={isFlipping || Boolean(lockedResult)}
                  onClick={() => setCoinCall('SHIELD')}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-black transition disabled:opacity-60 ${
                    coinCall === 'SHIELD' ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-950 text-slate-200 border-slate-700'
                  }`}
                >
                  <span className="w-7 h-7 shrink-0"><CoinShieldFaceSVG /></span>
                  <div className="text-left leading-tight">
                    <div>SHIELD CREST</div>
                    <div className="text-xs opacity-75">Back (Tails)</div>
                  </div>
                </button>
              </div>
            </div>

            {lockedResult ? (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Verified Fair Result: {lockedResult.winnerName} Won!
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-amber-300">
                  #{lockedResult.auditCode || auditTag} • LOCKED
                </span>
              </div>
            ) : (
              <button
                type="button"
                disabled={isFlipping}
                onClick={flipCoin}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98] disabled:opacity-60"
              >
                <RotateCw className={`w-4 h-4 ${isFlipping ? 'animate-spin' : ''}`} />
                {isFlipping
                  ? 'Tossing Official Coin...'
                  : `Toss Coin (${callingTeam === 'TEAM1' ? t1Label : t2Label} calls ${coinCall === 'CROWN' ? 'King Crown' : 'Victory Shield'})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toss Winner (Locked in Digital Fair mode after flip!) & Elected Decision */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-400 font-bold mb-1.5 flex items-center justify-between">
            <span>Toss Won By</span>
            {lockedResult && (
              <span className="text-xs text-emerald-400 font-black inline-flex items-center gap-0.5">
                <Lock className="w-3 h-3" /> Anti-Cheat Locked
              </span>
            )}
          </label>
          <div className="flex gap-1.5">
            {useTeamSideTokens && !lockedResult && (
              <button
                type="button"
                disabled={tossMode === 'DIGITAL' && !lockedResult ? false : Boolean(lockedResult)}
                onClick={() => onChangeWinner('PENDING')}
                className={`flex-1 py-2 px-2 rounded-xl font-bold border truncate ${
                  tossWinner === 'PENDING' || !tossWinner
                    ? 'bg-slate-800 text-amber-300 border-amber-400/50'
                    : 'bg-slate-900 text-slate-400 border-slate-700'
                }`}
              >
                At Ground
              </button>
            )}
            {[
              { val: t1Val, label: team1Name || 'Team 1' },
              { val: t2Val, label: team2Name || 'Team 2' },
            ].map((opt) => {
              const lockWinnerBtn = Boolean(lockedResult) || (tossMode === 'DIGITAL' && isFlipping);
              return (
                <button
                  key={opt.val}
                  type="button"
                  disabled={lockWinnerBtn}
                  onClick={() => {
                    if (tossMode === 'DIGITAL' && !lockedResult) {
                      setTossMode('PHYSICAL');
                    }
                    onChangeWinner(opt.val);
                    if (!tossDecision) onChangeDecision(dec1);
                  }}
                  title={
                    lockedResult
                      ? 'Fair toss result is locked to prevent tampering'
                      : opt.label
                  }
                  className={`flex-1 min-w-0 py-2 px-2.5 rounded-xl font-black border truncate transition ${
                    tossWinner === opt.val
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                      : 'bg-slate-900 text-slate-300 border-slate-700 disabled:opacity-45'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-slate-400 font-bold mb-1.5">
            {resolvedWinnerName ? `${resolvedWinnerName} Elected To` : 'Elected To'}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {tossOptions.map((choice) => {
              const selected =
                tossDecision === choice.value ||
                tossDecisionLabel(sport, tossDecision) === choice.label ||
                (choice.value === dec1 && !tossDecision && Boolean(resolvedWinnerName));
              const disabled = useTeamSideTokens && tossWinner === 'PENDING';
              return (
                <button
                  key={choice.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChangeDecision(choice.value)}
                  className={`py-2 px-3 rounded-xl font-black border flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
                    selected && !disabled
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="truncate">{choice.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clear Resulting Play Order Banner */}
      {resolvedWinnerName && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex flex-wrap items-center justify-between gap-2 font-bold">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <Sparkles className="w-3.5 h-3.5 text-amber-300 inline mr-1" />
              {resolvedWinnerName} won the toss &amp; elected to {tossDecisionLabel(sport, tossDecision) || tossOptions[0].label}.
            </span>
          </span>
          {isCricket && (
            <span className="text-xs text-amber-300">
              {team1BatsFirst ? team1Name : team2Name} Bats 1st • {team1BatsFirst ? team2Name : team1Name} Bowls 1st
            </span>
          )}
        </div>
      )}
    </div>
  );
};
