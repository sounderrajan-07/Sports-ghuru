import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, RotateCw, Sparkles } from 'lucide-react';
import { tossOptionsForSport, tossDecisionLabel } from '../../lib/toss.js';
import { MOTION_DURATION_MS, MOTION_EASING } from '../../lib/motionTokens.js';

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

function getSecureOutcome(): 'CROWN' | 'SHIELD' {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return (arr[0] & 1) === 0 ? 'CROWN' : 'SHIELD';
  }
  return Math.random() < 0.5 ? 'CROWN' : 'SHIELD';
}

const CoinCrownFaceSVG: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-xl">
    <defs>
      <radialGradient id="sgGoldRim" cx="32%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="40%" stopColor="#f59e0b" />
        <stop offset="82%" stopColor="#b45309" />
        <stop offset="100%" stopColor="#78350f" />
      </radialGradient>
      <radialGradient id="sgGoldCore" cx="38%" cy="32%" r="72%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="58%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </radialGradient>
      <path id="sgTopArcC" d="M 22,60 A 38,38 0 1,1 98,60" />
      <path id="sgBotArcC" d="M 96,64 A 36,36 0 1,1 24,64" />
    </defs>
    <circle cx="60" cy="60" r="58" fill="url(#sgGoldRim)" />
    {Array.from({ length: 48 }).map((_, i) => (
      <line
        key={i}
        x1="60"
        y1="2"
        x2="60"
        y2="6"
        stroke="#fef9c3"
        strokeOpacity="0.7"
        strokeWidth="1.2"
        transform={`rotate(${i * 7.5} 60 60)`}
      />
    ))}
    <circle cx="60" cy="60" r="51" fill="url(#sgGoldCore)" stroke="#78350f" strokeWidth="1.6" />
    <circle cx="60" cy="60" r="46" fill="none" stroke="#fef9c3" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="2 3" />
    <text fill="#451a03" fontSize="6.6" fontWeight="900" letterSpacing="1.3" textAnchor="middle">
      <textPath href="#sgTopArcC" startOffset="50%">
        SPORTS GHURU
      </textPath>
    </text>
    <text fill="#451a03" fontSize="6.6" fontWeight="900" letterSpacing="1.4" textAnchor="middle">
      <textPath href="#sgBotArcC" startOffset="50%">
        KING CROWN
      </textPath>
    </text>
    <g transform="translate(34, 37) scale(1.08)">
      <path
        d="M5 31 L2 11 L15 20 L24 4 L33 20 L46 11 L43 31 Z"
        fill="#451a03"
        stroke="#fef3c7"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="5" y="34" width="38" height="5" rx="2" fill="#451a03" stroke="#fef3c7" strokeWidth="1" />
      <circle cx="24" cy="4" r="2.8" fill="#fef08a" />
      <circle cx="2" cy="11" r="2.3" fill="#fef08a" />
      <circle cx="46" cy="11" r="2.3" fill="#fef08a" />
    </g>
  </svg>
);

const CoinShieldFaceSVG: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-xl">
    <defs>
      <radialGradient id="sgSilverOuter" cx="32%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="52%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </radialGradient>
      <radialGradient id="sgSilverCore" cx="38%" cy="32%" r="72%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="55%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </radialGradient>
      <path id="sgTopArcS" d="M 22,60 A 38,38 0 1,1 98,60" />
      <path id="sgBotArcS" d="M 96,64 A 36,36 0 1,1 24,64" />
    </defs>
    <circle cx="60" cy="60" r="58" fill="url(#sgSilverOuter)" />
    {Array.from({ length: 48 }).map((_, i) => (
      <line
        key={i}
        x1="60"
        y1="2"
        x2="60"
        y2="6"
        stroke="#fef9c3"
        strokeOpacity="0.7"
        strokeWidth="1.2"
        transform={`rotate(${i * 7.5} 60 60)`}
      />
    ))}
    <circle cx="60" cy="60" r="46" fill="url(#sgSilverCore)" stroke="#334155" strokeWidth="1.6" />
    <circle cx="60" cy="60" r="42" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1" strokeDasharray="2 3" />
    <text fill="#1e293b" fontSize="6.4" fontWeight="900" letterSpacing="1.3" textAnchor="middle">
      <textPath href="#sgTopArcS" startOffset="50%">
        SPORTS GHURU
      </textPath>
    </text>
    <text fill="#1e293b" fontSize="6.4" fontWeight="900" letterSpacing="1.3" textAnchor="middle">
      <textPath href="#sgBotArcS" startOffset="50%">
        SHIELD CREST
      </textPath>
    </text>
    <g transform="translate(38, 35)">
      <path
        d="M22 3 L40 10 V24 C40 36 31 44 22 48 C13 44 4 36 4 24 V10 Z"
        fill="#0f172a"
        stroke="#f59e0b"
        strokeWidth="2.1"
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
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [tossMode, setTossMode] = useState<'DIGITAL' | 'PHYSICAL'>('DIGITAL');
  const [callingTeam, setCallingTeam] = useState<'TEAM1' | 'TEAM2'>('TEAM1');
  const [coinCall, setCoinCall] = useState<'CROWN' | 'SHIELD'>('CROWN');
  const [isFlipping, setIsFlipping] = useState(false);
  const [isReplay, setIsReplay] = useState(false);
  const [flipDegX, setFlipDegX] = useState(0);
  const [liftY, setLiftY] = useState(0);
  const [landedPulse, setLandedPulse] = useState(false);
  const [choiceSlammed, setChoiceSlammed] = useState(false);
  const [lockedResult, setLockedResult] = useState<{
    outcome: 'CROWN' | 'SHIELD';
    winnerSide: 'TEAM1' | 'TEAM2';
    winnerName: string;
    proofCode: string;
    mode: 'DIGITAL' | 'PHYSICAL';
  } | null>(() =>
    initialLockedWinner
      ? {
          outcome: 'CROWN',
          winnerSide: initialLockedWinner === team2Name ? 'TEAM2' : 'TEAM1',
          winnerName: initialLockedWinner,
          proofCode: 'TOSS-SAVED',
          mode: 'DIGITAL',
        }
      : null
  );

  const reducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const t1Label = team1Short || team1Name || 'Team 1';
  const t2Label = team2Short || team2Name || 'Team 2';
  const t1Val = useTeamSideTokens ? 'TEAM1' : team1Name;
  const t2Val = useTeamSideTokens ? 'TEAM2' : team2Name;
  const tossOptions = tossOptionsForSport(sport);

  const runFlipAnimation = (outcome: 'CROWN' | 'SHIELD', onDone: () => void) => {
    setIsFlipping(true);
    setLandedPulse(false);

    if (reducedMotion) {
      setFlipDegX(outcome === 'CROWN' ? 0 : 180);
      window.setTimeout(() => {
        setIsFlipping(false);
        setLandedPulse(true);
        onDone();
      }, 320);
      return;
    }

    // Minimum 6 full turns (2160deg) with ease-in-out-quart deceleration
    setFlipDegX((prev) => {
      const nextBase = Math.ceil(prev / 360) * 360 + 2160;
      return outcome === 'CROWN' ? nextBase : nextBase + 180;
    });
    setLiftY(-120);

    // Peak then slow-motion landing
    window.setTimeout(() => setLiftY(0), Math.round(MOTION_DURATION_MS.tossFlip * 0.56));
    window.setTimeout(() => {
      setIsFlipping(false);
      setLandedPulse(true);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(20); } catch {}
      }
      onDone();
    }, MOTION_DURATION_MS.tossFlip + 220);
  };

  const handleDigitalToss = () => {
    if (isFlipping || lockedResult) return;
    setIsReplay(false);
    const outcome = getSecureOutcome();
    runFlipAnimation(outcome, () => {
      const callerWon = outcome === coinCall;
      const winnerSide: 'TEAM1' | 'TEAM2' = callerWon ? callingTeam : callingTeam === 'TEAM1' ? 'TEAM2' : 'TEAM1';
      const winnerName = winnerSide === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2';
      onChangeWinner(winnerSide === 'TEAM1' ? t1Val : t2Val);
      if (!tossDecision && tossOptions[0]) onChangeDecision(tossOptions[0].value);
      setLockedResult({
        outcome,
        winnerSide,
        winnerName,
        proofCode: `TOSS-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        mode: 'DIGITAL',
      });
    });
  };

  const handleReplay = () => {
    if (!lockedResult || isFlipping || lockedResult.mode === 'PHYSICAL') return;
    setIsReplay(true);
    runFlipAnimation(lockedResult.outcome, () => {
      // Replay NEVER changes the locked result!
    });
  };

  const handlePhysicalSelect = (side: 'TEAM1' | 'TEAM2') => {
    if (lockedResult) return;
    const winnerName = side === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2';
    onChangeWinner(side === 'TEAM1' ? t1Val : t2Val);
    if (!tossDecision && tossOptions[0]) onChangeDecision(tossOptions[0].value);
    setLandedPulse(true);
    setLockedResult({
      outcome: 'CROWN',
      winnerSide: side,
      winnerName,
      proofCode: `GRND-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      mode: 'PHYSICAL',
    });
  };

  useEffect(() => {
    if (tossDecision && lockedResult) {
      setChoiceSlammed(true);
      const t = window.setTimeout(() => setChoiceSlammed(false), 320);
      return () => window.clearTimeout(t);
    }
  }, [tossDecision]);

  const faceLabel = (f: 'CROWN' | 'SHIELD') =>
    f === 'CROWN'
      ? lang === 'ta' ? 'கிரீடம் (Heads)' : 'King Crown (Heads)'
      : lang === 'ta' ? 'கேடயம் (Tails)' : 'Shield Crest (Tails)';

  const resolvedWinnerName =
    lockedResult?.winnerName ||
    (tossWinner === 'TEAM1' || tossWinner === team1Name
      ? team1Name
      : tossWinner === 'TEAM2' || tossWinner === team2Name
        ? team2Name
        : '');

  const callerName = callingTeam === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2';

  return (
    <div className="rounded-3xl bg-[#060b19] border border-slate-800 p-4 sm:p-5 space-y-4 text-xs">
      {/* Header + Mode + EN/TA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-white text-sm sm:text-base">
          {lang === 'ta' ? 'டாஸ் (Toss)' : 'Match Toss'}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
            {(['DIGITAL', 'PHYSICAL'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={isFlipping || Boolean(lockedResult)}
                onClick={() => setTossMode(m)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  tossMode === m ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                } disabled:opacity-60`}
              >
                {m === 'DIGITAL' ? (lang === 'ta' ? 'காயின்' : 'Coin Flip') : (lang === 'ta' ? 'மைதானம்' : 'Ground Toss')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
            className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-bold text-slate-300"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>
        </div>
      </div>

      {/* Captains Faceoff Strip (long names wrap cleanly, zero truncation) */}
      <div className="grid grid-cols-2 gap-2.5">
        {(['TEAM1', 'TEAM2'] as const).map((side) => {
          const name = side === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2';
          const short = side === 'TEAM1' ? t1Label : t2Label;
          const isWinner = lockedResult?.winnerSide === side;
          const isCaller = !lockedResult && callingTeam === side;
          return (
            <div
              key={side}
              className={`rounded-2xl p-3 border text-center transition-all ${
                isWinner
                  ? 'bg-emerald-500/15 border-emerald-400 shadow-lg'
                  : isCaller
                    ? 'bg-amber-500/10 border-amber-400/50'
                    : 'bg-slate-900/70 border-slate-800 opacity-75'
              }`}
            >
              <div className="text-[11px] font-black uppercase text-slate-400">
                {isWinner
                  ? lang === 'ta' ? 'வென்றார்' : 'Winner'
                  : isCaller
                    ? lang === 'ta' ? 'கால்' : 'Calling'
                    : short}
              </div>
              <div className="font-black text-white text-xs sm:text-sm break-words mt-0.5 leading-snug">
                {name}
              </div>
            </div>
          );
        })}
      </div>

      {/* DIGITAL 3D COIN STAGE (160px mobile / 220px desktop) */}
      {tossMode === 'DIGITAL' && (
        <div className="relative rounded-2xl bg-gradient-to-b from-[#0f172a] via-[#060b19] to-[#020617] border border-slate-800 px-4 py-6 flex flex-col items-center justify-center gap-4 overflow-hidden">
          {/* Plain call line */}
          {!lockedResult && (
            <div className="text-xs font-bold text-amber-300 text-center">
              {callerName} {lang === 'ta' ? 'கால்:' : 'calls'} {faceLabel(coinCall)}
            </div>
          )}

          {/* Coin Container with Perspective */}
          <div className="relative flex flex-col items-center justify-center min-h-[190px] sm:min-h-[248px]">
            {/* Landing dust / light ring */}
            {landedPulse && !reducedMotion && (
              <span
                aria-hidden="true"
                className="sg-coin-ring-land pointer-events-none absolute w-36 h-36 sm:w-48 sm:h-48 rounded-full border-4 border-amber-300"
              />
            )}

            <div
              className="w-[160px] h-[160px] sm:w-[220px] sm:h-[220px]"
              style={{ perspective: '900px' }}
            >
              <div
                className="relative w-full h-full"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `translate3d(0, ${liftY}px, 0) rotateX(${flipDegX}deg) scale(${landedPulse && !reducedMotion ? 1.02 : 1})`,
                  transition: reducedMotion
                    ? 'opacity 280ms ease-out'
                    : isFlipping
                      ? `transform ${MOTION_DURATION_MS.tossFlip}ms ${MOTION_EASING.inOutQuart}`
                      : `transform 360ms ${MOTION_EASING.spring}`,
                }}
              >
                {/* Face A: King Crown */}
                <div
                  className="absolute inset-0 rounded-full overflow-hidden"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <CoinCrownFaceSVG />
                  {isFlipping && !reducedMotion && (
                    <span
                      aria-hidden="true"
                      className="sg-coin-shine pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                    />
                  )}
                </div>
                {/* Face B: Shield Crest */}
                <div
                  className="absolute inset-0 rounded-full overflow-hidden"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
                >
                  <CoinShieldFaceSVG />
                  {isFlipping && !reducedMotion && (
                    <span
                      aria-hidden="true"
                      className="sg-coin-shine pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Dynamic contact shadow scaling with height */}
            <div
              aria-hidden="true"
              className="mt-4 h-3 rounded-full bg-black/70 blur-md transition-all"
              style={{
                width: liftY < 0 ? '72px' : '128px',
                opacity: liftY < 0 ? 0.35 : 0.75,
                transitionDuration: `${MOTION_DURATION_MS.tossFlip / 2}ms`,
              }}
            />
          </div>

          {/* Pre-flip Controls OR Locked Result */}
          {!lockedResult ? (
            <div className="w-full max-w-sm space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(['TEAM1', 'TEAM2'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    disabled={isFlipping}
                    onClick={() => setCallingTeam(side)}
                    className={`min-h-[40px] px-2 rounded-xl border font-bold break-words ${
                      callingTeam === side
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {side === 'TEAM1' ? t1Label : t2Label} calls
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['CROWN', 'SHIELD'] as const).map((face) => (
                  <button
                    key={face}
                    type="button"
                    disabled={isFlipping}
                    onClick={() => setCoinCall(face)}
                    className={`min-h-[42px] px-2 rounded-xl border font-bold ${
                      coinCall === face
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-200 border-slate-700'
                    }`}
                  >
                    {faceLabel(face)}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isFlipping}
                onClick={handleDigitalToss}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {isFlipping
                  ? lang === 'ta' ? 'காயின் சுற்றுகிறது…' : 'Flipping coin…'
                  : lang === 'ta' ? 'காயினைச் சுழற்று' : 'Flip the Coin'}
              </button>
            </div>
          ) : (
            <div className="w-full max-w-sm text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-black">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isReplay ? 'Replay · ' : ''}
                {faceLabel(lockedResult.outcome)} — {lockedResult.winnerName}{' '}
                {lang === 'ta' ? 'டாஸ் வென்றது!' : 'won the toss!'}
              </div>
              <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> #{lockedResult.proofCode} · Locked
                </span>
                <button
                  type="button"
                  disabled={isFlipping}
                  onClick={handleReplay}
                  className="text-amber-300 hover:text-amber-200 font-bold inline-flex items-center gap-1"
                >
                  <RotateCw className="w-3 h-3" /> Replay
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PHYSICAL GROUND TOSS MODE (NO fake flip!) */}
      {tossMode === 'PHYSICAL' && !lockedResult && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-center">
          <div className="text-xs font-bold text-slate-200">
            {lang === 'ta'
              ? 'மைதானத்தில் டாஸ் முடிந்தவுடன் வென்ற அணியைத் தேர்வு செய்யவும்:'
              : 'Enter the physical ground toss winner:'}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(['TEAM1', 'TEAM2'] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => handlePhysicalSelect(side)}
                className="min-h-[48px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs break-words"
              >
                {side === 'TEAM1' ? team1Name || 'Team 1' : team2Name || 'Team 2'} won
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ANIMATED CHOICE MOMENT (Bat First / Bowl First consequence cards) */}
      {lockedResult && (
        <div className="rounded-2xl bg-slate-900/90 border border-slate-700 p-4 space-y-3">
          <div className="text-center text-xs font-black text-white">
            {resolvedWinnerName} {lang === 'ta' ? 'தேர்வு:' : 'choose:'}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {tossOptions.map((opt) => {
              const selected = tossDecision === opt.value;
              const label = tossDecisionLabel(sport, opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeDecision(opt.value)}
                  className={`min-h-[56px] px-3 py-2.5 rounded-2xl border font-black text-xs sm:text-sm transition-all ${
                    selected
                      ? `bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg ${choiceSlammed ? 'sg-choice-slam' : ''}`
                      : 'bg-slate-950 text-slate-300 border-slate-700 opacity-75 hover:opacity-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {tossDecision && (
            <div className="text-center text-xs font-bold text-emerald-300">
              {resolvedWinnerName} will {tossDecisionLabel(sport, tossDecision).toLowerCase()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
