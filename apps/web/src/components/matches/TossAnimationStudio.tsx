import React, { useEffect, useRef, useState } from 'react';
import '../../styles/celebration-prototype.css';
import { Check, Lock, RotateCw } from 'lucide-react';
import { tossOptionsForSport, tossDecisionLabel } from '../../lib/toss.js';
import { api } from '../../lib/api.js';

interface Props {
  matchId?: string;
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

type CoinFace = 'heads' | 'tails';
type TossPhase = 'call' | 'called' | 'spinning' | 'choice' | 'confirmed';

function getSecureOutcome(): CoinFace {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return (arr[0] & 1) === 0 ? 'heads' : 'tails';
  }
  return Math.random() < 0.5 ? 'heads' : 'tails';
}

function vibrate(pattern: number[]) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  } catch {}
}

const WaIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.1Z" />
  </svg>
);

const IgIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.2c3.2 0 3.6 0 4.9.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.9.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9-.1-1.3-.1-1.6-.1-4.8s0-3.6.1-4.8C2.4 4 4 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2Zm0 3.6a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4Zm0 10.2a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9Z" />
  </svg>
);

const DlIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v10.6l3.6-3.6L17 11.4l-5 5-5-5 1.4-1.4L12 13.6V3h0ZM5 19h14v2.5H5V19Z" transform="translate(0,-1)" />
  </svg>
);

const BatIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g transform="rotate(38 12 12)" fill="currentColor">
      <rect x="8.6" y="1.6" width="6.8" height="13.4" rx="3.2" />
      <rect x="10.7" y="14.6" width="2.6" height="7.6" rx="1.3" />
    </g>
  </svg>
);

const BallIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <path
      d="M7 4.5 Q12 12 7 19.5M17 4.5 Q12 12 17 19.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeDasharray="2.6 2.2"
    />
  </svg>
);

function initialsBadge(short?: string, name?: string): string {
  const s = String(short || '').trim();
  if (s && s.length <= 4) return s.toUpperCase();
  const words = String(name || 'TM').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
  return (words[0] || 'TM').slice(0, 3).toUpperCase();
}

export const TossAnimationStudio: React.FC<Props> = ({
  matchId,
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
  const [coinCall, setCoinCall] = useState<CoinFace | null>(null);
  const [phase, setPhase] = useState<TossPhase>(() => {
    if (initialLockedWinner) return tossDecision ? 'confirmed' : 'choice';
    return 'call';
  });
  const [isReplay, setIsReplay] = useState(false);
  const [copiedPoster, setCopiedPoster] = useState(false);
  const [lockedResult, setLockedResult] = useState<{
    outcome: CoinFace;
    winnerSide: 'TEAM1' | 'TEAM2';
    winnerName: string;
    proofCode: string;
    mode: 'DIGITAL' | 'PHYSICAL';
    calledFace: CoinFace | null;
    callerSide: 'TEAM1' | 'TEAM2';
  } | null>(() =>
    initialLockedWinner
      ? {
          outcome: 'heads',
          winnerSide: initialLockedWinner === team2Name ? 'TEAM2' : 'TEAM1',
          winnerName: initialLockedWinner,
          proofCode: 'SG-SAVED',
          mode: 'DIGITAL',
          calledFace: null,
          callerSide: 'TEAM1',
        }
      : null
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const confettiRef = useRef<HTMLDivElement | null>(null);
  const coinRef = useRef<HTMLDivElement | null>(null);
  const coinShadowRef = useRef<HTMLDivElement | null>(null);
  const landRingRef = useRef<HTMLDivElement | null>(null);
  const landRing2Ref = useRef<HTMLDivElement | null>(null);
  const coinStreaksRef = useRef<HTMLDivElement | null>(null);
  const shineFrontRef = useRef<HTMLSpanElement | null>(null);
  const shineBackRef = useRef<HTMLSpanElement | null>(null);
  const callBannerRef = useRef<HTMLDivElement | null>(null);
  const landedWordRef = useRef<HTMLDivElement | null>(null);
  const resultPanelRef = useRef<HTMLDivElement | null>(null);
  const tossPosterRef = useRef<HTMLDivElement | null>(null);

  const timersRef = useRef<number[]>([]);
  const animsRef = useRef<Animation[]>([]);
  const coinAnimsRef = useRef<Animation[]>([]);
  const landedRef = useRef(false);
  const phaseRef = useRef<TossPhase>(phase);
  const outcomeRef = useRef<CoinFace>(lockedResult?.outcome || 'heads');

  phaseRef.current = phase;

  const isRM =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const t1Name = team1Name || 'Home Team';
  const t2Name = team2Name || 'Away Team';
  const t1Label = team1Short || t1Name;
  const t2Label = team2Short || t2Name;
  const t1Badge = initialsBadge(team1Short, t1Name);
  const t2Badge = initialsBadge(team2Short, t2Name);
  const t1Val = useTeamSideTokens ? 'TEAM1' : t1Name;
  const t2Val = useTeamSideTokens ? 'TEAM2' : t2Name;
  const tossOptions = tossOptionsForSport(sport);

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timersRef.current.push(t);
    return t;
  };
  const runAnim = (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
    const a = (el as HTMLElement).animate(frames, opts);
    animsRef.current.push(a);
    return a;
  };
  const clearCoinAnims = () => {
    coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    coinAnimsRef.current = [];
  };
  const clearAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    animsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    animsRef.current = [];
    clearCoinAnims();
    if (confettiRef.current) confettiRef.current.innerHTML = '';
  };

  const spawnConfetti = (colors: string[], count: number) => {
    if (isRM || !confettiRef.current) return;
    const h = rootRef.current?.clientHeight || 520;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'sg-proto-confetti';
      const size = 6 + Math.random() * 6;
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${size}px`;
      p.style.height = `${size * (0.45 + Math.random() * 0.9)}px`;
      p.style.background = colors[i % colors.length];
      if (Math.random() > 0.72) p.style.borderRadius = '50%';
      confettiRef.current.appendChild(p);
      const drift = (Math.random() - 0.5) * 140;
      const spin = (Math.random() - 0.5) * 900;
      runAnim(
        p,
        [
          { transform: 'translate3d(0,-6%,0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${drift}px,${h + 40}px,0) rotate(${spin}deg)`, opacity: 0.9 },
        ],
        {
          duration: 1450 + Math.random() * 900,
          delay: Math.random() * 300,
          easing: 'cubic-bezier(.22,.61,.36,1)',
          fill: 'both',
        }
      );
    }
  };

  const startCoinIdle = () => {
    clearCoinAnims();
    if (!coinRef.current || !coinShadowRef.current) return;
    if (isRM) {
      const deg = outcomeRef.current === 'tails' && lockedResult ? 180 : 0;
      coinAnimsRef.current.push(
        coinRef.current.animate([{ transform: `translateY(14px) rotateX(${deg}deg)` }], { duration: 1, fill: 'both' })
      );
      return;
    }
    const baseDeg = lockedResult?.outcome === 'tails' ? 180 : 0;
    coinAnimsRef.current.push(
      coinRef.current.animate(
        [
          { transform: `translateY(18px) rotateX(${baseDeg - 8}deg) rotateY(-6deg)` },
          { transform: `translateY(4px) rotateX(${baseDeg + 8}deg) rotateY(6deg)` },
        ],
        { duration: 1900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }
      )
    );
    coinAnimsRef.current.push(
      coinShadowRef.current.animate(
        [
          { transform: 'scale(1)', opacity: 0.85 },
          { transform: 'scale(0.82)', opacity: 0.58 },
        ],
        { duration: 1900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }
      )
    );
    [shineFrontRef.current, shineBackRef.current].forEach((s, i) => {
      if (!s) return;
      coinAnimsRef.current.push(
        s.animate(
          [
            { transform: 'translateX(-170%) skewX(-18deg)' },
            { transform: 'translateX(310%) skewX(-18deg)' },
          ],
          { duration: 1100, delay: 450 + i * 2400, iterations: Infinity, easing: 'ease-in-out' }
        )
      );
    });
  };

  useEffect(() => {
    if (tossMode === 'DIGITAL' && phase === 'call') {
      later(startCoinIdle, 30);
    } else if (tossMode === 'DIGITAL' && lockedResult && (phase === 'choice' || phase === 'confirmed')) {
      const deg = lockedResult.outcome === 'tails' ? 180 : 0;
      clearCoinAnims();
      if (coinRef.current) {
        coinAnimsRef.current.push(
          coinRef.current.animate([{ transform: `translateY(14px) scale(1) rotateX(${deg}deg)` }], {
            duration: 1,
            fill: 'both',
          })
        );
      }
    }
    return clearAll;
  }, [tossMode]);

  useEffect(() => {
    if (lockedResult && tossDecision && phase === 'choice') {
      // Keep choice highlighted briefly then allow viewing poster
      return;
    }
    if (phase === 'confirmed' && tossPosterRef.current) {
      runAnim(
        tossPosterRef.current,
        [
          { transform: 'translateY(32px) scale(.95)', opacity: 0 },
          { transform: 'translateY(-4px) scale(1.012)', opacity: 1, offset: 0.72 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
        { duration: isRM ? 360 : 540, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
    }
  }, [phase]);

  const landCoin = () => {
    if (landedRef.current) return;
    landedRef.current = true;
    vibrate([65, 30, 45]);
    if (isRM) return;
    [landRingRef.current, landRing2Ref.current].forEach((ring, i) => {
      runAnim(ring, [{ transform: 'scale(.35)', opacity: 0.9 }, { transform: 'scale(1.55)', opacity: 0 }], {
        duration: 720,
        delay: i * 180,
        easing: 'cubic-bezier(.16,.84,.3,1)',
        fill: 'both',
      });
    });
    runAnim(flashRef.current, [{ opacity: 0 }, { opacity: 0.16, offset: 0.3 }, { opacity: 0 }], {
      duration: 280,
      easing: 'ease-out',
      fill: 'both',
    });
    runAnim(
      shakeRef.current,
      [
        { transform: 'translate(0,0)' },
        { transform: 'translate(-4px,3px)', offset: 0.3 },
        { transform: 'translate(3px,-2px)', offset: 0.6 },
        { transform: 'translate(0,0)' },
      ],
      { duration: 260, easing: 'ease-out', fill: 'both' }
    );
  };

  const revealOutcome = (res: CoinFace, winnerSide: 'TEAM1' | 'TEAM2', winnerName: string, code: string, callerSide: 'TEAM1' | 'TEAM2', calledFace: CoinFace, replayOnly: boolean) => {
    landCoin();
    setPhase(replayOnly && tossDecision ? 'confirmed' : 'choice');
    phaseRef.current = replayOnly && tossDecision ? 'confirmed' : 'choice';

    runAnim(callBannerRef.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'both' });
    runAnim(
      landedWordRef.current,
      isRM
        ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
        : [
            { transform: 'translateY(-24px) scale(2)', opacity: 0 },
            { transform: 'translateY(0) scale(.94)', opacity: 1, offset: 0.52 },
            { transform: 'translateY(-4px) scale(1.04)', opacity: 1, offset: 0.74 },
            { transform: 'translateY(0) scale(1)', opacity: 1 },
          ],
      { duration: isRM ? 360 : 500, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
    );
    runAnim(
      raysRef.current,
      [
        { transform: 'scale(.6) rotate(0deg)', opacity: 0 },
        { transform: 'scale(1.05) rotate(10deg)', opacity: 0.9, offset: 0.55 },
        { transform: 'scale(1.12) rotate(20deg)', opacity: 0.68 },
      ],
      { duration: 2200, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );

    if (!replayOnly) {
      onChangeWinner(winnerSide === 'TEAM1' ? t1Val : t2Val);
      if (!tossDecision && tossOptions[0]) onChangeDecision(tossOptions[0].value);
      setLockedResult({
        outcome: res,
        winnerSide,
        winnerName,
        proofCode: code,
        mode: 'DIGITAL',
        calledFace,
        callerSide,
      });
      later(() => spawnConfetti(['#ffd60a', '#ffffff', '#22d3ee', '#00e5a0'], 40), isRM ? 60 : 200);
    }

    later(() => {
      if (resultPanelRef.current) {
        runAnim(
          resultPanelRef.current,
          [
            { transform: 'translateY(22px)', opacity: 0 },
            { transform: 'translateY(0)', opacity: 1 },
          ],
          { duration: isRM ? 320 : 480, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
        );
      }
    }, 50);
  };

  const launchPhysicsSpin = (res: CoinFace, onDone: () => void) => {
    landedRef.current = false;
    outcomeRef.current = res;
    setPhase('spinning');
    phaseRef.current = 'spinning';
    vibrate([35]);

    const duration = isRM ? 1050 : 2750;
    const total = (isRM ? 360 : 360 * 8) + (res === 'tails' ? 180 : 0);
    const stops: [number, number, number, number][] = isRM
      ? [
          [0, 26, 0, 0.95],
          [0.5, -52, 0.55, 1.03],
          [0.88, 16, 1, 1],
          [1, 14, 1, 1],
        ]
      : [
          [0, 30, 0, 0.93],
          [0.08, -28, 0.11, 1.0],
          [0.24, -108, 0.36, 1.06],
          [0.42, -138, 0.57, 1.08],
          [0.6, -104, 0.74, 1.05],
          [0.76, -42, 0.9, 1.02],
          [0.88, 18, 1, 1.0],
          [0.93, -6, 1, 1.01],
          [0.97, 15, 1, 1.0],
          [1, 14, 1, 1.0],
        ];
    const frames: Keyframe[] = stops.map((s, i) => {
      let wobble = 0;
      if (!isRM && i === stops.length - 3) wobble = 16;
      if (!isRM && i === stops.length - 2) wobble = -7;
      const squash = !isRM && i === stops.length - 4 ? ' scale(1.07,.9)' : ` scale(${s[3]})`;
      return {
        transform: `translateY(${s[1]}px)${squash} rotateX(${total * s[2] + wobble}deg)`,
        offset: s[0],
      };
    });

    clearCoinAnims();
    if (coinRef.current) {
      coinAnimsRef.current.push(
        coinRef.current.animate(frames, { duration, easing: 'linear', fill: 'both' })
      );
    }
    if (coinShadowRef.current) {
      coinAnimsRef.current.push(
        coinShadowRef.current.animate(
          [
            { transform: 'scale(.95)', opacity: 0.85, offset: 0 },
            { transform: 'scale(.42)', opacity: 0.25, offset: 0.42 },
            { transform: 'scale(.7)', opacity: 0.55, offset: 0.76 },
            { transform: 'scale(1.08)', opacity: 0.95, offset: 0.88 },
            { transform: 'scale(.9)', opacity: 0.75, offset: 0.93 },
            { transform: 'scale(1)', opacity: 0.88, offset: 1 },
          ],
          { duration, easing: 'linear', fill: 'both' }
        )
      );
    }
    if (!isRM) {
      runAnim(
        coinStreaksRef.current,
        [
          { transform: 'translateY(16px) rotate(0deg)', opacity: 0 },
          { transform: 'translateY(-78px) rotate(130deg)', opacity: 0.8, offset: 0.3 },
          { transform: 'translateY(-116px) rotate(260deg)', opacity: 0.65, offset: 0.55 },
          { transform: 'translateY(-18px) rotate(360deg)', opacity: 0 },
        ],
        { duration: duration * 0.82, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'both' }
      );
      [shineFrontRef.current, shineBackRef.current].forEach((s) => {
        if (!s) return;
        coinAnimsRef.current.push(
          s.animate(
            [
              { transform: 'translateX(-170%) skewX(-18deg)' },
              { transform: 'translateX(310%) skewX(-18deg)' },
            ],
            { duration: 600, delay: 180, iterations: 4, easing: 'ease-in-out' }
          )
        );
      });
    }
    later(landCoin, duration * 0.88);
    later(onDone, duration + 140);
  };

  const pendingRevealRef = useRef<(() => void) | null>(null);

  const handleCallAndFlip = async (face: CoinFace) => {
    if (phaseRef.current !== 'call' || lockedResult) return;
    setIsReplay(false);
    setCoinCall(face);
    setPhase('called');
    phaseRef.current = 'called';
    vibrate([25]);

    later(() => {
      runAnim(
        callBannerRef.current,
        isRM
          ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [
              { transform: 'translateY(-20px) scale(1.6)', opacity: 0 },
              { transform: 'translateY(0) scale(.94)', opacity: 1, offset: 0.55 },
              { transform: 'translateY(0) scale(1)', opacity: 1 },
            ],
        { duration: isRM ? 320 : 440, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    }, 20);

    clearCoinAnims();
    if (coinRef.current) {
      coinAnimsRef.current.push(
        coinRef.current.animate(
          [
            { transform: 'translateY(14px) scale(1) rotateX(0deg)' },
            { transform: 'translateY(30px) scale(.94,.88) rotateX(0deg)', offset: 0.7 },
            { transform: 'translateY(32px) scale(.93,.87) rotateX(0deg)' },
          ],
          { duration: isRM ? 280 : 580, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }
        )
      );
    }

    const callerSide = callingTeam;
    let res: CoinFace = getSecureOutcome();
    let winnerSide: 'TEAM1' | 'TEAM2' = face === res ? callerSide : callerSide === 'TEAM1' ? 'TEAM2' : 'TEAM1';
    let winnerName = winnerSide === 'TEAM1' ? t1Name : t2Name;
    // Never emit a fake verified proof code before the server confirms it.
    let code = matchId ? 'OFFLINE-PENDING' : 'PREVIEW-ONLY';

    if (matchId && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const resp = await api.post(`/matches/${matchId}/toss/flip`, {
          callingTeam: callerSide,
          callChoice: face,
        });
        const serverData = resp?.data;
        if (serverData?.landedSide === 'heads' || serverData?.landedSide === 'tails') {
          res = serverData.landedSide;
          winnerSide = serverData.winnerSide === 'TEAM2' ? 'TEAM2' : 'TEAM1';
          winnerName = serverData.tossWinner || (winnerSide === 'TEAM1' ? t1Name : t2Name);
          code = String(serverData.proofCode || 'SG-SYNCED');
        }
      } catch {
        // Offline / transient network fallback: keep smooth UX with honest pending code
        code = 'OFFLINE-PENDING';
      }
    }

    const finishFn = () => {
      pendingRevealRef.current = null;
      revealOutcome(res, winnerSide, winnerName, code, callerSide, face, false);
    };
    pendingRevealRef.current = finishFn;
    later(() => launchPhysicsSpin(res, finishFn), isRM ? 310 : 620);
  };

  const handleReplay = () => {
    if (!lockedResult || lockedResult.mode !== 'DIGITAL' || phaseRef.current === 'spinning') return;
    setIsReplay(true);
    setCoinCall(lockedResult.calledFace);
    const finishFn = () => {
      pendingRevealRef.current = null;
      revealOutcome(
        lockedResult.outcome,
        lockedResult.winnerSide,
        lockedResult.winnerName,
        lockedResult.proofCode,
        lockedResult.callerSide,
        lockedResult.calledFace || lockedResult.outcome,
        true
      );
    };
    pendingRevealRef.current = finishFn;
    launchPhysicsSpin(lockedResult.outcome, finishFn);
  };

  const handleSkipSpin = () => {
    if (phaseRef.current !== 'spinning' || !pendingRevealRef.current) return;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    clearCoinAnims();
    const deg = outcomeRef.current === 'tails' ? 180 : 0;
    if (coinRef.current) {
      coinAnimsRef.current.push(
        coinRef.current.animate([{ transform: `translateY(14px) scale(1) rotateX(${deg}deg)` }], {
          duration: 1,
          fill: 'both',
        })
      );
    }
    if (coinShadowRef.current) {
      coinAnimsRef.current.push(
        coinShadowRef.current.animate([{ transform: 'scale(1)', opacity: 0.88 }], { duration: 1, fill: 'both' })
      );
    }
    pendingRevealRef.current();
  };

  const handlePhysicalSelect = (side: 'TEAM1' | 'TEAM2') => {
    if (lockedResult) return;
    const winnerName = side === 'TEAM1' ? t1Name : t2Name;
    onChangeWinner(side === 'TEAM1' ? t1Val : t2Val);
    if (!tossDecision && tossOptions[0]) onChangeDecision(tossOptions[0].value);
    setLockedResult({
      outcome: 'heads',
      winnerSide: side,
      winnerName,
      proofCode: matchId ? 'GRND-PENDING' : 'PREVIEW-ONLY',
      mode: 'PHYSICAL',
      calledFace: null,
      callerSide: side,
    });
    setPhase('choice');
    phaseRef.current = 'choice';
  };

  const handleChooseDecision = (val: string) => {
    onChangeDecision(val);
    vibrate([25, 40, 25]);
    setPhase('confirmed');
    phaseRef.current = 'confirmed';
  };

  const copyTossSummary = async () => {
    if (!lockedResult) return;
    const decisionText = tossDecision ? tossDecisionLabel(sport, tossDecision).toLowerCase() : '';
    const line = `${lockedResult.winnerName} won the toss${decisionText ? ` and elected to ${decisionText}` : ''} (${t1Label} vs ${t2Label} · Proof ${lockedResult.proofCode}).`;
    try {
      await navigator.clipboard.writeText(line);
      setCopiedPoster(true);
      later(() => setCopiedPoster(false), 1800);
    } catch {}
  };

  const resolvedWinnerName =
    lockedResult?.winnerName ||
    (tossWinner === 'TEAM1' || tossWinner === t1Name
      ? t1Name
      : tossWinner === 'TEAM2' || tossWinner === t2Name
        ? t2Name
        : '');

  const callerLabel = callingTeam === 'TEAM1' ? t1Label : t2Label;
  const callerShort = callingTeam === 'TEAM1' ? t1Badge : t2Badge;
  const winnerIsTeam1 = lockedResult?.winnerSide === 'TEAM1';
  const showSportBatBall = /cricket/i.test(sport);

  return (
    <div
      ref={rootRef}
      className="relative overflow-hidden rounded-3xl border border-sky-200/30 p-4 sm:p-5 text-white shadow-2xl"
      style={{
        fontFamily: 'var(--sgp-body)',
        containerType: 'inline-size',
        background:
          'radial-gradient(520px 340px at 85% -12%, rgba(34,211,238,.26), transparent 62%), radial-gradient(460px 360px at -20% 108%, rgba(255,214,10,.15), transparent 60%), linear-gradient(170deg, #0b1e47 0%, #07122b 52%, #050e24 100%)',
      }}
    >
      {/* Diagonal pitch stripes overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'repeating-linear-gradient(115deg, transparent 0 46px, rgba(140,190,255,.05) 46px 48px, transparent 48px 110px)',
        }}
      />

      {/* Stadium floodlights */}
      <div className="sg-proto-floodlights" aria-hidden="true"><i /><i /></div>

      {/* Sunburst rays & impact layers */}
      <div ref={shakeRef} className="relative z-10 space-y-3.5">
        <div ref={raysRef} className="sg-proto-rays" style={{ '--accent': '#ffc21c', top: '42%' } as React.CSSProperties} aria-hidden="true" />
        <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
        <div ref={flashRef} className="sg-proto-flash" aria-hidden="true" />

        {/* Header bar: Mode switch + EN/TA */}
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <div>
            <div
              className="text-2xl sm:text-3xl font-bold uppercase leading-none text-[#ffc21c]"
              style={{ fontFamily: 'var(--sgp-display)', textShadow: '0 0 28px rgba(255,194,28,0.45)' }}
            >
              {lang === 'ta' ? 'டாஸ்' : 'Coin toss'}
            </div>
            <div className="text-xs font-bold text-[#a9bce0] mt-0.5" lang="ta">
              {lang === 'ta' ? 'டாஸ் போடலாமா?' : `${sport} • Official Ceremony`}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-[#081634]/90 border border-sky-200/25 p-0.5">
              {(['DIGITAL', 'PHYSICAL'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={phase === 'spinning' || phase === 'called' || Boolean(lockedResult)}
                  onClick={() => setTossMode(m)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                    tossMode === m ? 'bg-[#ffd60a] text-[#07122b]' : 'text-[#a9bce0] hover:text-white'
                  } disabled:opacity-60`}
                >
                  {m === 'DIGITAL' ? (lang === 'ta' ? 'காயின்' : 'Coin Flip') : (lang === 'ta' ? 'மைதானம்' : 'Ground')}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
              className="px-2.5 py-1.5 rounded-xl bg-[#081634]/90 border border-sky-200/25 text-[11px] font-extrabold text-white"
            >
              {lang === 'en' ? 'தமிழ்' : 'EN'}
            </button>
          </div>
        </div>

        {/* Captains faceoff cards */}
        <div className="sg-proto-captains mx-auto max-w-full" style={{ marginTop: 4 }}>
          <div
            className={`sg-proto-captain csk min-w-0 ${
              lockedResult
                ? winnerIsTeam1 ? 'is-winner' : 'is-loser'
                : callingTeam === 'TEAM1' ? 'is-calling' : ''
            }`}
            onClick={() => {
              if (!lockedResult && phase === 'call') setCallingTeam('TEAM1');
            }}
            style={{ cursor: !lockedResult && phase === 'call' ? 'pointer' : 'default' }}
          >
            <span className="cap-badge">{t1Badge}</span>
            <span className="min-w-0">
              <span className="cap-name block break-words text-sm sm:text-base">{t1Name}</span>
              <span className="cap-role">
                {lockedResult
                  ? winnerIsTeam1 ? (lang === 'ta' ? 'வென்றார்' : 'Won the toss') : (lang === 'ta' ? 'தோல்வி' : 'Lost the toss')
                  : callingTeam === 'TEAM1' ? (lang === 'ta' ? 'கால்' : 'Captain calls') : (lang === 'ta' ? 'காத்திருப்பு' : 'Tap to call')}
              </span>
            </span>
          </div>

          <span className="sg-proto-vs-dot">VS</span>

          <div
            className={`sg-proto-captain rcb min-w-0 ${
              lockedResult
                ? !winnerIsTeam1 ? 'is-winner' : 'is-loser'
                : callingTeam === 'TEAM2' ? 'is-calling' : ''
            }`}
            onClick={() => {
              if (!lockedResult && phase === 'call') setCallingTeam('TEAM2');
            }}
            style={{ cursor: !lockedResult && phase === 'call' ? 'pointer' : 'default' }}
          >
            <span className="cap-badge">{t2Badge}</span>
            <span className="min-w-0">
              <span className="cap-name block break-words text-sm sm:text-base">{t2Name}</span>
              <span className="cap-role">
                {lockedResult
                  ? !winnerIsTeam1 ? (lang === 'ta' ? 'வென்றார்' : 'Won the toss') : (lang === 'ta' ? 'தோல்வி' : 'Lost the toss')
                  : callingTeam === 'TEAM2' ? (lang === 'ta' ? 'கால்' : 'Captain calls') : (lang === 'ta' ? 'காத்திருப்பு' : 'Tap to call')}
              </span>
            </span>
          </div>
        </div>

        {/* DIGITAL 3D PROTOTYPE COIN STAGE */}
        {tossMode === 'DIGITAL' && (
          <div
            className="sg-proto-coin-stage"
            onClick={phase === 'spinning' ? handleSkipSpin : undefined}
            style={{
              minHeight: '268px',
              paddingTop: '24px',
              cursor: phase === 'spinning' ? 'pointer' : 'default',
            }}
          >
            <div className="sg-proto-pitch" style={{ bottom: '4%', height: '76px' }} aria-hidden="true" />
            <div ref={coinShadowRef} className="sg-proto-coin-shadow" style={{ bottom: '7%', width: '164px', marginLeft: '-82px' }} aria-hidden="true" />
            <div ref={landRingRef} className="sg-proto-land-ring" style={{ bottom: '5%', width: '184px', marginLeft: '-92px' }} aria-hidden="true" />
            <div ref={landRing2Ref} className="sg-proto-land-ring" style={{ bottom: '5%', width: '184px', marginLeft: '-92px' }} aria-hidden="true" />
            <div ref={coinStreaksRef} className="sg-proto-coin-streaks" aria-hidden="true">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <i key={deg} style={{ transform: `rotate(${deg}deg)` }} />
              ))}
            </div>

            <div
              ref={coinRef}
              className="sg-proto-coin"
              style={{ width: 'clamp(146px, 42cqw, 186px)' }}
              aria-hidden="true"
            >
              {/* Front: Heads / Crown */}
              <div className="sg-proto-coin-face front">
                <span className="coin-brand" style={{ fontSize: '9.5px' }}>Sports Ghuru</span>
                <svg className="coin-emblem" viewBox="0 0 100 62" aria-hidden="true">
                  <path d="M6 54 L14 16 L36 36 L50 8 L64 36 L86 16 L94 54 Z" fill="#7a5200" />
                  <rect x="6" y="54" width="88" height="7" rx="3.5" fill="#7a5200" />
                  <circle cx="14" cy="12" r="6" fill="#7a5200" />
                  <circle cx="50" cy="6" r="6" fill="#7a5200" />
                  <circle cx="86" cy="12" r="6" fill="#7a5200" />
                </svg>
                <span className="coin-word" style={{ fontSize: 'clamp(22px, 6.8cqw, 30px)' }}>Heads</span>
                <span className="speed-lines"><i /><i /><i /></span>
                <span ref={shineFrontRef} className="sg-proto-coin-shine" />
              </div>

              {/* Back: Tails / Ball */}
              <div className="sg-proto-coin-face back">
                <span className="coin-brand" style={{ fontSize: '9.5px' }}>Sports Ghuru</span>
                <svg className="coin-emblem" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#dbe8ff" strokeWidth="7" />
                  <path d="M28 16 Q50 50 28 84" fill="none" stroke="#dbe8ff" strokeWidth="6" strokeDasharray="7 6" />
                  <path d="M72 16 Q50 50 72 84" fill="none" stroke="#dbe8ff" strokeWidth="6" strokeDasharray="7 6" />
                </svg>
                <span className="coin-word" style={{ fontSize: 'clamp(22px, 6.8cqw, 30px)' }}>Tails</span>
                <span className="speed-lines"><i /><i /><i /></span>
                <span ref={shineBackRef} className="sg-proto-coin-shine" />
              </div>
            </div>

            <div
              ref={callBannerRef}
              className="sg-proto-call-banner text-center"
              style={{ top: '0%', fontSize: 'clamp(22px, 6.8cqw, 30px)' }}
              aria-hidden="true"
            >
              {coinCall && (
                <>
                  {callerShort} calls <span className="call-face">{coinCall}!</span>
                </>
              )}
            </div>

            <div
              ref={landedWordRef}
              className={`sg-proto-landed-word text-center ${lockedResult?.outcome === 'tails' ? 'is-tails' : ''}`}
              style={{ top: '-2%', fontSize: 'clamp(42px, 13cqw, 62px)' }}
              aria-hidden="true"
            >
              {lockedResult && phase !== 'spinning' && phase !== 'call' && phase !== 'called'
                ? `${lockedResult.outcome}!`
                : ''}
            </div>

            {phase === 'spinning' && (
              <div className="absolute bottom-1 right-1 text-[11px] font-extrabold uppercase tracking-wider text-sky-200/80">
                Tap to reveal
              </div>
            )}
          </div>
        )}

        {/* PANEL 1: Call Heads / Tails (Digital) */}
        {tossMode === 'DIGITAL' && (phase === 'call' || phase === 'called') && !lockedResult && (
          <div className="space-y-2 text-center">
            <div className="sg-proto-call-prompt text-sm sm:text-base">
              <span className="who">{callerLabel}</span> — {lang === 'ta' ? 'அழைக்கவும்!' : 'call it!'}
            </div>
            <div className="sg-proto-call-sub" lang="ta">
              {lang === 'ta' ? 'ஹெட்ஸா, டெய்ல்ஸா? (மேலே அணி மாற்றலாம்)' : 'Tap Heads or Tails to launch flip'}
            </div>
            <div className="sg-proto-call-row" style={{ marginTop: 10 }}>
              <button
                type="button"
                disabled={phase !== 'call'}
                className={`sg-proto-call-btn sg-proto-call-heads ${
                  coinCall === 'heads' ? 'is-picked' : coinCall ? 'is-dimmed' : ''
                }`}
                style={{ minHeight: '72px', fontSize: '23px' }}
                onClick={() => handleCallAndFlip('heads')}
              >
                Heads<small lang="ta">கிரீடம்</small>
              </button>
              <button
                type="button"
                disabled={phase !== 'call'}
                className={`sg-proto-call-btn sg-proto-call-tails ${
                  coinCall === 'tails' ? 'is-picked' : coinCall ? 'is-dimmed' : ''
                }`}
                style={{ minHeight: '72px', fontSize: '23px' }}
                onClick={() => handleCallAndFlip('tails')}
              >
                Tails<small lang="ta">பந்து</small>
              </button>
            </div>
          </div>
        )}

        {/* PANEL 2: Physical Ground Toss */}
        {tossMode === 'PHYSICAL' && !lockedResult && (
          <div className="rounded-2xl bg-[#081634]/85 border border-sky-200/25 p-4 space-y-3 text-center">
            <div className="text-xs font-extrabold text-white">
              {lang === 'ta'
                ? 'மைதானத்தில் டாஸ் முடிந்தவுடன் வென்ற அணியைத் தேர்வு செய்யவும்:'
                : 'Select the physical ground toss winner:'}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['TEAM1', 'TEAM2'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => handlePhysicalSelect(side)}
                  className="min-h-[52px] px-3 rounded-2xl border border-amber-300/60 bg-gradient-to-br from-[#ffe45c] to-[#ffb300] text-[#07122b] font-black text-xs sm:text-sm break-words shadow-lg active:scale-[0.97]"
                >
                  {side === 'TEAM1' ? t1Name : t2Name} won
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PANEL 3: Winner Choice (Bat First / Bowl First or sport-specific options) */}
        {lockedResult && phase === 'choice' && (
          <div ref={resultPanelRef} className="space-y-2.5 text-center">
            <div
              className="text-2xl sm:text-3xl font-bold uppercase text-white leading-tight"
              style={{ fontFamily: 'var(--sgp-display)' }}
            >
              <span className={winnerIsTeam1 ? 'sg-proto-win-csk' : 'sg-proto-win-rcb'}>
                {resolvedWinnerName}
              </span>{' '}
              {lang === 'ta' ? 'டாஸ் வென்றது!' : 'won the toss'}
            </div>

            {lockedResult.mode === 'DIGITAL' && (
              <div className="text-xs font-bold text-[#a9bce0]">
                {isReplay ? 'Replay · ' : ''}
                {lockedResult.calledFace ? (
                  <>
                    Called <b className="text-white uppercase">{lockedResult.calledFace}</b> • Landed{' '}
                    <b className="text-white uppercase">{lockedResult.outcome}</b>
                    {lockedResult.calledFace === lockedResult.outcome ? ' — call correct!' : ' — call missed'}
                  </>
                ) : (
                  <>Landed <b className="text-white uppercase">{lockedResult.outcome}</b></>
                )}
              </div>
            )}

            <div className="inline-flex items-center justify-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#a9bce0]">
              <span className="inline-flex items-center gap-1"><Lock className="w-3 h-3" /> Proof {lockedResult.proofCode}</span>
              {lockedResult.mode === 'DIGITAL' && (
                <button
                  type="button"
                  onClick={handleReplay}
                  className="text-[#ffd60a] hover:text-yellow-200 inline-flex items-center gap-1"
                >
                  <RotateCw className="w-3 h-3" /> Replay
                </button>
              )}
            </div>

            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#a9bce0] pt-1">
              {resolvedWinnerName} {lang === 'ta' ? 'தேர்வு:' : 'elects to'}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {tossOptions.map((opt, idx) => {
                const label = tossDecisionLabel(sport, opt.value);
                const isBat = /bat/i.test(opt.value) || /bat/i.test(label);
                const isFirst = idx === 0;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleChooseDecision(opt.value)}
                    className={`sg-proto-choice-btn ${isFirst ? 'sg-proto-choice-bat' : 'sg-proto-choice-bowl'}`}
                    style={{ minHeight: '60px', fontSize: 'clamp(17px, 5cqw, 22px)' }}
                  >
                    {showSportBatBall && (isBat ? <BatIcon /> : <BallIcon />)}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* PANEL 4: Official Toss Result Poster */}
        {lockedResult && phase === 'confirmed' && (
          <div className="space-y-3">
            <div ref={tossPosterRef} className="sg-proto-toss-poster text-left" style={{ opacity: 1 }}>
              <div className="sg-proto-poster-kicker">Official toss result</div>
              <div className="sg-proto-poster-line" style={{ fontSize: 'clamp(22px, 6.8cqw, 30px)' }}>
                <span className={winnerIsTeam1 ? 'sg-proto-win-csk' : 'sg-proto-win-rcb'}>
                  {resolvedWinnerName}
                </span>{' '}
                won the toss &amp; elected to{' '}
                {tossDecision ? tossDecisionLabel(sport, tossDecision).toLowerCase() : 'play first'}
              </div>
              <div className="sg-proto-poster-meta">
                {lockedResult.calledFace ? `Called ${lockedResult.calledFace} • ` : ''}
                {lockedResult.mode === 'DIGITAL' ? `Landed ${lockedResult.outcome} • ` : 'Ground toss • '}
                Proof {lockedResult.proofCode} • {t1Label} vs {t2Label}
              </div>

              <div className="sg-proto-poster-share">
                <span className="share-label text-xs sm:text-sm">
                  {copiedPoster ? (
                    <span className="inline-flex items-center gap-1 text-[#00e5a0]">
                      <Check className="w-4 h-4" /> Toss summary copied
                    </span>
                  ) : (
                    'Share toss poster'
                  )}
                </span>
                <button type="button" onClick={copyTossSummary} aria-label="Share on WhatsApp" className="sg-proto-share-icon sg-proto-si-wa cursor-pointer">
                  <WaIcon />
                </button>
                <button type="button" onClick={copyTossSummary} aria-label="Copy for Instagram" className="sg-proto-share-icon sg-proto-si-ig cursor-pointer">
                  <IgIcon />
                </button>
                <button type="button" onClick={copyTossSummary} aria-label="Copy toss result" className="sg-proto-share-icon sg-proto-si-dl cursor-pointer">
                  <DlIcon />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setPhase('choice');
                  phaseRef.current = 'choice';
                }}
                className="px-3 py-2 rounded-xl border border-sky-200/30 bg-[#081634]/85 font-bold text-slate-200 hover:text-white"
              >
                Change decision
              </button>
              {lockedResult.mode === 'DIGITAL' && (
                <button
                  type="button"
                  onClick={handleReplay}
                  className="px-3.5 py-2 rounded-xl border border-amber-300/50 bg-[#081634]/85 font-extrabold text-[#ffd60a] inline-flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" /> Replay flip
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
