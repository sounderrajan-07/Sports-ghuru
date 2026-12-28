import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX, X } from 'lucide-react';
import {
  detectDeviceMotionTier,
  isDataSaverActive,
  MOTION_DURATION_MS,
  MOTION_EASING,
  PARTICLE_BUDGET_BY_TIER,
  recordSlowFrameDowngrade,
  type CelebrationVariant,
  type DeviceMotionTier,
} from '../../lib/motionTokens.js';
import {
  loadCelebrationSettings,
  saveCelebrationSettings,
  type CelebrationEventPayload,
  type CelebrationSettings,
} from '../../lib/celebrationEngine.js';

interface CelebrationStageProps {
  event: CelebrationEventPayload | null;
  variant: CelebrationVariant;
  onComplete: () => void;
  onShareMoment?: (event: CelebrationEventPayload) => void;
}

interface MomentTheme {
  accent: string;
  accent2: string;
  heroEn: string;
  heroTa: string;
  shareTitle: string;
  confetti: string[];
  confettiCount: number;
  vibrate: number[];
}

const THEMES: Record<string, MomentTheme> = {
  SIX: {
    accent: '#ffd60a',
    accent2: '#ff8a00',
    heroEn: 'Six!',
    heroTa: 'ஆறு!',
    shareTitle: 'Share this moment',
    confetti: ['#ffd60a', '#ffffff', '#22d3ee', '#ff8a00'],
    confettiCount: 72,
    vibrate: [30, 40, 70],
  },
  FOUR: {
    accent: '#00e5a0',
    accent2: '#22d3ee',
    heroEn: 'Four!',
    heroTa: 'நான்கு!',
    shareTitle: 'Share this moment',
    confetti: ['#00e5a0', '#22d3ee', '#ffffff'],
    confettiCount: 40,
    vibrate: [25],
  },
  WICKET: {
    accent: '#ff5a2e',
    accent2: '#ff8a00',
    heroEn: 'Wicket!',
    heroTa: 'விக்கெட்!',
    shareTitle: 'Share this moment',
    confetti: ['#ff5a2e', '#ff8a00', '#ffffff'],
    confettiCount: 34,
    vibrate: [55, 35, 85],
  },
  FIFTY: {
    accent: '#ffc21c',
    accent2: '#ffe45c',
    heroEn: 'Fifty!',
    heroTa: 'ஐம்பது!',
    shareTitle: 'Download milestone poster',
    confetti: ['#ffc21c', '#ffe45c', '#ffffff', '#ff8a00'],
    confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  HUNDRED: {
    accent: '#ffc21c',
    accent2: '#ffe45c',
    heroEn: 'Hundred!',
    heroTa: 'சதம்!',
    shareTitle: 'Download century poster',
    confetti: ['#ffc21c', '#ffe45c', '#ffffff', '#00e5a0', '#22d3ee'],
    confettiCount: 120,
    vibrate: [40, 50, 40, 50, 100],
  },
  FIVE_WICKET: {
    accent: '#ffc21c',
    accent2: '#ff5a2e',
    heroEn: 'Five-for!',
    heroTa: '5 விக்கெட்!',
    shareTitle: 'Download 5-for poster',
    confetti: ['#ffc21c', '#ff5a2e', '#ffffff', '#ff8a00'],
    confettiCount: 90,
    vibrate: [55, 35, 55, 35, 90],
  },
  HAT_TRICK: {
    accent: '#ffc21c',
    accent2: '#22d3ee',
    heroEn: 'Hat-trick!',
    heroTa: 'ஹாட்ரிக்!',
    shareTitle: 'Share hat-trick poster',
    confetti: ['#ffc21c', '#ff5a2e', '#22d3ee', '#ffffff'],
    confettiCount: 100,
    vibrate: [45, 30, 45, 30, 90],
  },
  MATCH_WIN: {
    accent: '#00e5a0',
    accent2: '#ffc21c',
    heroEn: 'Victory!',
    heroTa: 'வெற்றி!',
    shareTitle: 'Share victory poster',
    confetti: ['#ffc21c', '#00e5a0', '#22d3ee', '#ffffff'],
    confettiCount: 115,
    vibrate: [40, 40, 60, 40, 100],
  },
  SERIES_WIN: {
    accent: '#ffc21c',
    accent2: '#00e5a0',
    heroEn: 'Series Won!',
    heroTa: 'தொடர் வெற்றி!',
    shareTitle: 'Share series poster',
    confetti: ['#ffc21c', '#ffe45c', '#00e5a0', '#22d3ee', '#ffffff'],
    confettiCount: 120,
    vibrate: [50, 40, 50, 40, 110],
  },
  MVP_ANNOUNCED: {
    accent: '#ffc21c',
    accent2: '#22d3ee',
    heroEn: 'MVP!',
    heroTa: 'ஆட்டநாயகன்!',
    shareTitle: 'Share MVP card',
    confetti: ['#ffc21c', '#22d3ee', '#00e5a0', '#ffffff'],
    confettiCount: 96,
    vibrate: [40, 40, 80],
  },
  MAIDEN: {
    accent: '#00e5a0',
    accent2: '#22d3ee',
    heroEn: 'Maiden!',
    heroTa: 'மெய்டன்!',
    shareTitle: 'Share this moment',
    confetti: [],
    confettiCount: 0,
    vibrate: [],
  },
};

function playOptionalTone(enabled: boolean, isWicket: boolean) {
  if (!enabled) return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isWicket ? [392, 294] : [523.25, 659.25];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.09);
      g.gain.setValueAtTime(0.06, ctx.currentTime + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.09 + 0.2);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.09);
      osc.stop(ctx.currentTime + idx * 0.09 + 0.22);
    });
  } catch {}
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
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

/**
 * Production Celebration Stage — powered by the Sports Ghuru WAAPI prototype choreography.
 * Portal layer above controls & bottom nav; restores focus on exit; tap-anywhere skip <300ms;
 * respects Full/Subtle/Off, data-saver, device tier, reduced-motion, and sound-off default.
 */
export const CelebrationStage: React.FC<CelebrationStageProps> = ({
  event,
  variant,
  onComplete,
  onShareMoment,
}) => {
  const [settings, setSettings] = useState<CelebrationSettings>(() => loadCelebrationSettings());
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showSettings, setShowSettings] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const darkenRef = useRef<HTMLDivElement | null>(null);
  const groundRef = useRef<HTMLDivElement | null>(null);
  const ropeRef = useRef<HTMLDivElement | null>(null);
  const stumpsRef = useRef<HTMLDivElement | null>(null);
  const s1Ref = useRef<HTMLSpanElement | null>(null);
  const s2Ref = useRef<HTMLSpanElement | null>(null);
  const s3Ref = useRef<HTMLSpanElement | null>(null);
  const b1Ref = useRef<HTMLSpanElement | null>(null);
  const b2Ref = useRef<HTMLSpanElement | null>(null);
  const batRef = useRef<HTMLDivElement | null>(null);
  const ballRef = useRef<HTMLDivElement | null>(null);
  const ghost0Ref = useRef<HTMLDivElement | null>(null);
  const ghost1Ref = useRef<HTMLDivElement | null>(null);
  const ghost2Ref = useRef<HTMLDivElement | null>(null);
  const confettiRef = useRef<HTMLDivElement | null>(null);
  const bigCountRef = useRef<HTMLDivElement | null>(null);
  const heroWordRef = useRef<HTMLHeadingElement | null>(null);
  const heroTamilRef = useRef<HTMLDivElement | null>(null);
  const dismissalRef = useRef<HTMLDivElement | null>(null);
  const extrasRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);
  const scoreChipRef = useRef<HTMLDivElement | null>(null);
  const scoreNumRef = useRef<HTMLSpanElement | null>(null);
  const sharePillRef = useRef<HTMLDivElement | null>(null);

  const animsRef = useRef<Animation[]>([]);
  const timersRef = useRef<number[]>([]);
  const rafsRef = useRef<number[]>([]);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const finishedRef = useRef(false);

  const systemReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const reducedMotion =
    settings.reducedMotionMode === 'always'
      ? true
      : settings.reducedMotionMode === 'never'
        ? false
        : systemReduced;

  const dataSaver = isDataSaverActive();
  const effectiveIntensity = dataSaver && settings.intensity === 'Full' ? 'Subtle' : settings.intensity;
  const tier: DeviceMotionTier =
    settings.tierOverride === 'auto' ? detectDeviceMotionTier() : settings.tierOverride;

  const evType = event?.eventType || 'SIX';
  const theme = THEMES[evType] || THEMES.SIX;
  const isWicket = evType === 'WICKET';
  const isFour = evType === 'FOUR';
  const isMaiden = evType === 'MAIDEN';
  const isFifty = evType === 'FIFTY';
  const isHundred = evType === 'HUNDRED';
  const isFiveFor = evType === 'FIVE_WICKET';
  const isHatTrick = evType === 'HAT_TRICK';
  const isWin = evType === 'MATCH_WIN' || evType === 'SERIES_WIN';
  const isMvp = evType === 'MVP_ANNOUNCED';
  const isMilestone = isFifty || isHundred;

  const cleanupAnimations = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    rafsRef.current.forEach((r) => window.cancelAnimationFrame(r));
    rafsRef.current = [];
    animsRef.current.forEach((a) => {
      try { a.cancel(); } catch {}
    });
    animsRef.current = [];
    if (confettiRef.current) confettiRef.current.innerHTML = '';
  };

  const finishAndRestoreFocus = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    cleanupAnimations();
    onComplete();
    try { prevFocusRef.current?.focus(); } catch {}
  };

  const handleSkip = () => {
    if (!event || finishedRef.current || isExiting) return;
    setIsExiting(true);
    const root = rootRef.current;
    if (root && typeof root.animate === 'function') {
      const a = root.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: reducedMotion ? 160 : 240,
        easing: 'ease-out',
        fill: 'both',
      });
      animsRef.current.push(a);
      a.onfinish = finishAndRestoreFocus;
      timersRef.current.push(window.setTimeout(finishAndRestoreFocus, MOTION_DURATION_MS.skipExit));
    } else {
      timersRef.current.push(window.setTimeout(finishAndRestoreFocus, reducedMotion ? 160 : 220));
    }
  };

  useEffect(() => {
    if (!event) return;
    finishedRef.current = false;
    prevFocusRef.current = document.activeElement as HTMLElement | null;

    if (effectiveIntensity === 'Off') {
      finishAndRestoreFocus();
      return;
    }

    setLang(event.language || 'en');
    setShowSettings(false);
    setIsExiting(false);

    // Subtle / Maiden non-blocking top banner
    if (isMaiden || effectiveIntensity === 'Subtle') {
      timersRef.current.push(
        window.setTimeout(() => handleSkip(), isMaiden ? 1400 : 1800)
      );
      return cleanupAnimations;
    }

    // Full WAAPI choreography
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
    const countUp = (el: HTMLElement | null, from: number, to: number, duration: number, delay: number) => {
      if (!el) return;
      if (from === to) {
        el.textContent = String(to);
        return;
      }
      later(() => {
        let start: number | null = null;
        const step = (ts: number) => {
          if (start === null) start = ts;
          const p = Math.min(1, (ts - start) / duration);
          el.textContent = String(Math.round(from + (to - from) * easeOutCubic(p)));
          if (p < 1) rafsRef.current.push(window.requestAnimationFrame(step));
        };
        rafsRef.current.push(window.requestAnimationFrame(step));
      }, delay);
    };

    const spawnConfetti = (colors: string[], requestedCount: number) => {
      if (reducedMotion || !confettiRef.current || tier === 'low') return;
      const budget = Math.min(requestedCount, PARTICLE_BUDGET_BY_TIER[tier]);
      if (budget <= 0) return;
      const h = rootRef.current?.clientHeight || window.innerHeight;
      for (let i = 0; i < budget; i++) {
        const p = document.createElement('span');
        p.className = 'sg-proto-confetti';
        const size = 7 + Math.random() * 7;
        p.style.left = `${Math.random() * 100}%`;
        p.style.width = `${size}px`;
        p.style.height = `${size * (0.45 + Math.random() * 0.9)}px`;
        p.style.background = colors[i % colors.length];
        if (Math.random() > 0.72) p.style.borderRadius = '50%';
        confettiRef.current.appendChild(p);
        const drift = (Math.random() - 0.5) * 150;
        const spin = (Math.random() - 0.5) * 900;
        runAnim(
          p,
          [
            { transform: 'translate3d(0,-6vh,0) rotate(0deg)', opacity: 1 },
            { transform: `translate3d(${drift}px,${h + 90}px,0) rotate(${spin}deg)`, opacity: 0.9 },
          ],
          {
            duration: 1650 + Math.random() * 1050,
            delay: Math.random() * 380,
            easing: 'cubic-bezier(.22,.61,.36,1)',
            fill: 'both',
          }
        );
      }
    };

    const ballFlight = (frames: Keyframe[], duration: number, delay: number) => {
      runAnim(ballRef.current, frames, { duration, delay, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' });
      if (reducedMotion) return;
      [ghost0Ref.current, ghost1Ref.current, ghost2Ref.current].forEach((g, i) => {
        const gf: Keyframe[] = frames.map((f, idx) => ({
          transform: f.transform,
          opacity: idx === 0 || idx === frames.length - 1 ? 0 : 0.42 - i * 0.12,
          offset: f.offset,
        }));
        runAnim(g, gf, {
          duration,
          delay: delay + 55 * (i + 1),
          easing: 'cubic-bezier(.3,.6,.4,1)',
          fill: 'both',
        });
      });
    };

    const rise = (el: Element | null, delay: number, fromY = 30) => {
      runAnim(
        el,
        [
          { transform: `translateY(${fromY}px)`, opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        { duration: reducedMotion ? 360 : 520, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
    };

    const slam = (delay: number) => {
      runAnim(
        raysRef.current,
        [
          { transform: 'scale(.55) rotate(0deg)', opacity: 0 },
          { transform: 'scale(1.04) rotate(9deg)', opacity: 0.95, offset: 0.55 },
          { transform: 'scale(1.12) rotate(20deg)', opacity: 0.75 },
        ],
        { duration: 2400, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );

      if (reducedMotion) {
        runAnim(
          heroWordRef.current,
          [
            { transform: 'scale(1.05)', opacity: 0 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          { duration: 400, delay, easing: 'ease-out', fill: 'both' }
        );
      } else {
        runAnim(
          heroWordRef.current,
          [
            { transform: 'translateY(-34px) scale(2.55)', opacity: 0 },
            { transform: 'translateY(0) scale(.93)', opacity: 1, offset: 0.52 },
            { transform: 'translateY(-5px) scale(1.045)', opacity: 1, offset: 0.74 },
            { transform: 'translateY(0) scale(1)', opacity: 1 },
          ],
          { duration: 560, delay, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
        );
        runAnim(
          flashRef.current,
          [{ opacity: 0 }, { opacity: 0.34, offset: 0.3 }, { opacity: 0 }],
          { duration: 340, delay: delay + 120, easing: 'ease-out', fill: 'both' }
        );
        if (tier !== 'low') {
          runAnim(
            shakeRef.current,
            [
              { transform: 'translate(0,0)' },
              { transform: 'translate(-7px,4px)', offset: 0.25 },
              { transform: 'translate(6px,-4px)', offset: 0.5 },
              { transform: 'translate(-3px,2px)', offset: 0.75 },
              { transform: 'translate(0,0)' },
            ],
            { duration: 320, delay: delay + 130, easing: 'ease-out', fill: 'both' }
          );
        }
      }

      runAnim(
        heroTamilRef.current,
        [
          { transform: 'translateY(18px) scale(.85)', opacity: 0 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
        { duration: 460, delay: delay + 190, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'both' }
      );

      later(() => {
        playOptionalTone(settings.soundEnabled, isWicket);
        if (settings.hapticsEnabled && !reducedMotion && tier !== 'low' && navigator.vibrate) {
          try { navigator.vibrate(theme.vibrate); } catch {}
        }
        spawnConfetti(theme.confetti, theme.confettiCount);
      }, delay + (reducedMotion ? 60 : 170));
    };

    const runsBefore = Number(event.teamScoreBefore ?? event.teamScoreAfter ?? 0);
    const runsAfter = Number(event.teamScoreAfter ?? runsBefore);
    const settle = (delay: number) => {
      if (isWicket) rise(dismissalRef.current, delay - 60, 22);
      if (extrasRef.current) rise(extrasRef.current, delay - 30, 20);
      rise(playerRef.current, delay, 34);
      rise(statsRef.current, delay + 110, 24);
      rise(scoreChipRef.current, delay + 220, 24);
      countUp(scoreNumRef.current, runsBefore, runsAfter, 720, delay + 260);
    };

    const shareIn = (delay: number) => {
      if (variant !== 'public') return;
      runAnim(
        sharePillRef.current,
        [
          { transform: 'translateY(130%)', opacity: 0 },
          { transform: 'translateY(-6px)', opacity: 1, offset: 0.72 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        { duration: reducedMotion ? 380 : 620, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
    };

    // Simple frame-rate monitor to degrade particles smoothly if struggling
    let slowFrames = 0;
    let lastTs = performance.now();
    const probe = (ts: number) => {
      const dt = ts - lastTs;
      lastTs = ts;
      if (dt > 34 && dt < 200) {
        slowFrames += 1;
        if (slowFrames >= 8) {
          recordSlowFrameDowngrade();
          if (confettiRef.current) confettiRef.current.innerHTML = '';
          return;
        }
      }
      if (!finishedRef.current) rafsRef.current.push(window.requestAnimationFrame(probe));
    };
    rafsRef.current.push(window.requestAnimationFrame(probe));

    const w = rootRef.current?.clientWidth || window.innerWidth;
    const h = rootRef.current?.clientHeight || window.innerHeight;
    const speedScale = variant === 'scorer' ? 0.76 : 1;

    if (evType === 'SIX') {
      runAnim(darkenRef.current, [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0 }], {
        duration: 700,
        easing: 'ease-out',
        fill: 'both',
      });
      ballFlight(
        [
          { transform: `translate(-70px,${h * 0.66}px) scale(.75)`, opacity: 0 },
          { transform: `translate(${w * 0.26}px,${h * 0.34}px) scale(1.05)`, opacity: 1, offset: 0.38 },
          { transform: `translate(${w * 0.58}px,${h * 0.15}px) scale(1.3)`, opacity: 1, offset: 0.68 },
          { transform: `translate(${w + 80}px,${h * 0.3}px) scale(1.45)`, opacity: 0 },
        ],
        reducedMotion ? 700 : 640,
        20
      );
      slam(Math.round(270 * speedScale));
      settle(Math.round(760 * speedScale));
      shareIn(1500);
      later(handleSkip, variant === 'scorer' ? 2100 : 3100);
    } else if (isFour) {
      const y = h * 0.63 - 17;
      runAnim(groundRef.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'both' });
      ballFlight(
        [
          { transform: `translate(-70px,${y}px) scale(.9)`, opacity: 0 },
          { transform: `translate(${w * 0.3}px,${y - 16}px) scale(1)`, opacity: 1, offset: 0.34 },
          { transform: `translate(${w * 0.62}px,${y}px) scale(1.05)`, opacity: 1, offset: 0.64 },
          { transform: `translate(${w + 80}px,${y - 8}px) scale(1.1)`, opacity: 0 },
        ],
        reducedMotion ? 700 : 540,
        10
      );
      runAnim(
        ropeRef.current,
        [
          { transform: 'scaleX(0)', opacity: 0 },
          { transform: 'scaleX(1)', opacity: 1, offset: 0.55 },
          { transform: 'scaleX(1)', opacity: 0.85 },
        ],
        { duration: 900, delay: 300, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      slam(Math.round(430 * speedScale));
      settle(Math.round(880 * speedScale));
      shareIn(1450);
      later(handleSkip, variant === 'scorer' ? 1850 : 2700);
    } else if (isWicket) {
      runAnim(
        stumpsRef.current,
        [
          { transform: 'translateY(46px) scale(.92)', opacity: 0 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
        { duration: 380, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      ballFlight(
        [
          { transform: `translate(-70px,${h * 0.58}px) scale(.85)`, opacity: 0 },
          { transform: `translate(${w * 0.3}px,${h * 0.47}px) scale(1)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${w / 2 - 17}px,${h * 0.28 + 66}px) scale(1.12)`, opacity: 1, offset: 0.92 },
          { transform: `translate(${w / 2 + 60}px,${h * 0.28 + 30}px) scale(1)`, opacity: 0 },
        ],
        reducedMotion ? 650 : 560,
        140
      );
      const hit = Math.round((reducedMotion ? 620 : 640) * speedScale);
      const parts: [Element | null, string][] = [
        [s2Ref.current, 'translate(52px,-118px) rotate(138deg)'],
        [s1Ref.current, 'translate(-38px,14px) rotate(-52deg)'],
        [s3Ref.current, 'translate(44px,10px) rotate(46deg)'],
        [b1Ref.current, 'translate(-86px,-132px) rotate(-260deg)'],
        [b2Ref.current, 'translate(96px,-156px) rotate(320deg)'],
      ];
      parts.forEach(([el, tf]) => {
        runAnim(
          el,
          [
            { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
            { transform: tf, opacity: reducedMotion ? 0.4 : 1 },
          ],
          { duration: reducedMotion ? 500 : 780, delay: hit, easing: 'cubic-bezier(.18,.7,.3,1)', fill: 'both' }
        );
      });
      runAnim(stumpsRef.current, [{ opacity: 1 }, { opacity: 0 }], {
        duration: 420,
        delay: hit + 760,
        easing: 'ease-out',
        fill: 'both',
      });
      slam(hit + 90);
      settle(hit + 560);
      shareIn(1750);
      later(handleSkip, variant === 'scorer' ? 2300 : 3300);
    } else if (isMilestone) {
      const target = event.milestoneCountTarget || (isHundred ? 100 : 50);
      if (bigCountRef.current) bigCountRef.current.textContent = '0';
      runAnim(
        batRef.current,
        [
          { transform: 'translateY(70px) rotate(26deg)', opacity: 0 },
          { transform: 'translateY(0) rotate(-14deg)', opacity: 0.95, offset: 0.62 },
          { transform: 'translateY(-16px) rotate(-34deg)', opacity: 0.95 },
        ],
        { duration: reducedMotion ? 700 : 1250, delay: 120, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      runAnim(
        bigCountRef.current,
        [
          { transform: 'scale(.6)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1, offset: 0.3 },
          { transform: 'scale(.72)', opacity: 1 },
        ],
        { duration: 1250, delay: 60, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      countUp(bigCountRef.current, 0, target, reducedMotion ? 500 : 950, 140);
      slam(1120);
      settle(1620);
      shareIn(2150);
      later(handleSkip, variant === 'scorer' ? 2900 : 3800);
    } else {
      // FIVE_WICKET / HAT_TRICK / MATCH_WIN / SERIES_WIN / MVP_ANNOUNCED
      runAnim(darkenRef.current, [{ opacity: 0 }, { opacity: 0.48, offset: 0.45 }, { opacity: 0 }], {
        duration: 650,
        easing: 'ease-out',
        fill: 'both',
      });
      slam(220);
      settle(680);
      shareIn(1550);
      later(handleSkip, variant === 'scorer' ? 2500 : evType === 'SERIES_WIN' ? 3900 : 3500);
    }

    rootRef.current?.focus({ preventScroll: true });
    return cleanupAnimations;
  }, [event?.eventId]);

  if (!event || typeof document === 'undefined' || effectiveIntensity === 'Off') return null;

  const updateSetting = <K extends keyof CelebrationSettings>(key: K, value: CelebrationSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveCelebrationSettings(next);
  };

  // MAIDEN or Subtle intensity: compact non-blocking top banner
  if (isMaiden || effectiveIntensity === 'Subtle') {
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        onClick={handleSkip}
        className="fixed top-4 inset-x-3 mx-auto max-w-md z-[9999] rounded-2xl border px-4 py-3 shadow-2xl flex items-center justify-between gap-3 cursor-pointer"
        style={{
          backgroundColor: '#07122b',
          borderColor: theme.accent,
          opacity: isExiting ? 0 : 1,
          transition: `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`,
        }}
      >
        <div className="min-w-0">
          <div className="text-lg font-black leading-none uppercase" style={{ color: theme.accent, fontFamily: 'var(--sgp-display)' }}>
            {lang === 'ta' ? theme.heroTa : theme.heroEn}
          </div>
          <div className="text-xs font-bold text-white mt-1 break-words">
            {event.playerName}
            {isWicket && event.dismissalText ? ` · ${lang === 'ta' ? event.dismissalTextTa || event.dismissalText : event.dismissalText}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-sm font-black" style={{ color: '#00e5a0' }}>
            {event.teamScoreAfter ?? 0}/{event.wicketsAfter ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Tap to dismiss</div>
        </div>
      </div>,
      document.body
    );
  }

  const displayTeam = event.teamShort || event.teamName || 'TEAM';
  const statsLine = isWicket
    ? [event.bowlerName ? `${event.bowlerName} strikes!` : '', event.bowlerFigures || ''].filter(Boolean).join(' • ')
    : event.playerScore || event.resultSummary || '';

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-label={`${theme.heroEn} ${event.playerName}. Tap to skip.`}
      data-kind={evType.toLowerCase()}
      onClick={() => {
        if (!showSettings) handleSkip();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleSkip();
        }
      }}
      className="sg-proto-takeover"
      style={
        {
          '--accent': theme.accent,
          '--accent-2': theme.accent2,
          ...(variant === 'broadcast' ? { background: 'transparent' } : {}),
        } as React.CSSProperties
      }
    >
      <div ref={shakeRef} className="sg-proto-shake">
        <div ref={raysRef} className="sg-proto-rays" aria-hidden="true" />
        <div ref={groundRef} className="sg-proto-ground" aria-hidden="true" />
        <div ref={ropeRef} className="sg-proto-rope" aria-hidden="true" />

        {isWicket && (
          <div ref={stumpsRef} className="sg-proto-stumps" aria-hidden="true">
            <span ref={s1Ref} className="sg-proto-stump s1" />
            <span ref={s2Ref} className="sg-proto-stump s2" />
            <span ref={s3Ref} className="sg-proto-stump s3" />
            <span ref={b1Ref} className="sg-proto-bail b1" />
            <span ref={b2Ref} className="sg-proto-bail b2" />
          </div>
        )}

        {isMilestone && (
          <div ref={batRef} className="sg-proto-bat-wrap" aria-hidden="true">
            <span className="sg-proto-bat-blade" />
            <span className="sg-proto-bat-handle" />
          </div>
        )}

        <div ref={ghost0Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ghost1Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ghost2Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ballRef} className="sg-proto-ball" aria-hidden="true" />

        <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
        <div ref={darkenRef} className="sg-proto-darken" aria-hidden="true" />
        <div ref={flashRef} className="sg-proto-flash" aria-hidden="true" />

        {/* Top controls (hidden in broadcast mode) */}
        {variant !== 'broadcast' && (
          <div
            className="absolute top-0 inset-x-0 px-4 pt-4 pb-2 flex items-center justify-between gap-2 z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
                className="min-h-[34px] px-3 rounded-full bg-[#081634]/85 border border-sky-200/30 text-xs font-bold text-white"
              >
                {lang === 'en' ? 'தமிழ்' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => updateSetting('soundEnabled', !settings.soundEnabled)}
                aria-label="Toggle sound"
                className="min-h-[34px] w-9 rounded-full bg-[#081634]/85 border border-sky-200/30 text-white flex items-center justify-center"
              >
                {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                className="min-h-[34px] px-2.5 rounded-full bg-[#081634]/85 border border-sky-200/30 text-[11px] font-bold text-white"
              >
                {showSettings ? 'Done' : 'Settings'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[34px] px-3 rounded-full bg-white/95 text-[#07122b] text-xs font-black inline-flex items-center gap-1 shadow-lg"
            >
              Skip <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showSettings && (
          <div
            className="absolute top-14 left-4 z-40 w-64 rounded-2xl bg-[#0a1a3d] border border-sky-200/30 p-3 space-y-2.5 text-left text-xs text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="font-bold text-slate-300 mb-1">Intensity</div>
              <div className="grid grid-cols-3 gap-1">
                {(['Full', 'Subtle', 'Off'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateSetting('intensity', m)}
                    className={`py-1 rounded-lg font-bold border ${
                      settings.intensity === m ? 'bg-[#00e5a0] text-[#07122b] border-[#00e5a0]' : 'bg-[#07122b] text-slate-300 border-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Sound (default off)</span>
              <input type="checkbox" checked={settings.soundEnabled} onChange={() => updateSetting('soundEnabled', !settings.soundEnabled)} className="accent-[#00e5a0]" />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Haptic vibration</span>
              <input type="checkbox" checked={settings.hapticsEnabled} onChange={() => updateSetting('hapticsEnabled', !settings.hapticsEnabled)} className="accent-[#00e5a0]" />
            </label>
          </div>
        )}

        <div className="sg-proto-content">
          {isMilestone && (
            <div ref={bigCountRef} className="sg-proto-big-count">
              0
            </div>
          )}

          <h2 ref={heroWordRef} className="sg-proto-hero-word">
            {lang === 'ta' ? theme.heroTa : theme.heroEn}
          </h2>
          <div ref={heroTamilRef} className="sg-proto-hero-tamil" lang="ta">
            {lang === 'ta' ? theme.heroEn : theme.heroTa}
          </div>

          {isWicket && (
            <div ref={dismissalRef} className="sg-proto-dismissal">
              {lang === 'ta'
                ? event.dismissalTextTa || event.dismissalText || 'அவுட்'
                : event.dismissalText || 'OUT'}
            </div>
          )}

          {(isFiveFor || isHatTrick || isWin || isMvp || event.secondaryNote) && (
            <div ref={extrasRef} className="mt-4 flex flex-col items-center gap-2 w-full max-w-xs" style={{ opacity: 0 }}>
              {event.secondaryNote && (
                <div className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold text-[#ffd60a]">
                  {event.secondaryNote}
                </div>
              )}
              {isFiveFor && (
                <div className="flex items-center justify-center gap-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className="w-3 h-9 rounded-full"
                      style={{ backgroundColor: '#ffc21c', boxShadow: '0 0 14px rgba(255,194,28,0.8)' }}
                    />
                  ))}
                </div>
              )}
              {isHatTrick && event.hatTrickVictims && event.hatTrickVictims.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 text-xs font-bold">
                  {event.hatTrickVictims.map((v, i) => (
                    <span key={i} className="px-2.5 py-0.5 rounded-full bg-[#081634]/90 border border-[#ffc21c]/50 text-white">
                      W{i + 1}: {v}
                    </span>
                  ))}
                </div>
              )}
              {isWin && event.seriesScoreDisplay && (
                <div className="text-3xl font-black text-[#ffc21c] tabular-nums" style={{ fontFamily: 'var(--sgp-display)' }}>
                  {event.seriesScoreDisplay}
                </div>
              )}
              {isWin && event.isWhitewash && (
                <div className="px-3 py-0.5 rounded-full bg-[#ffc21c] text-[#07122b] text-[11px] font-black uppercase">
                  Clean Sweep Whitewash
                </div>
              )}
              {isMvp && (
                <div className="w-full space-y-1 text-xs">
                  {event.mvpTotalPoints != null && (
                    <div className="text-3xl font-black text-[#00e5a0] tabular-nums" style={{ fontFamily: 'var(--sgp-display)' }}>
                      {event.mvpTotalPoints} PTS
                    </div>
                  )}
                  {(event.mvpTopLines || []).slice(0, 3).map((l, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-1 rounded-xl bg-[#081634]/90 border border-sky-200/25"
                    >
                      <span className="text-slate-200 font-semibold">{l.label}</span>
                      <span className="font-black text-[#00e5a0] tabular-nums">{l.points >= 0 ? `+${l.points}` : l.points}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div ref={playerRef} className="sg-proto-player">
            {isWicket && event.bowlerName ? event.bowlerName : event.playerName}
          </div>
          {statsLine && <div ref={statsRef} className="sg-proto-stats">{statsLine}</div>}

          <div ref={scoreChipRef} className="sg-proto-score-chip">
            {displayTeam} <span ref={scoreNumRef} className="num">{event.teamScoreAfter ?? 0}</span>/{event.wicketsAfter ?? 0}
            {event.oversDisplay ? <span className="text-sm text-slate-300 ml-2">({event.oversDisplay} ov)</span> : null}
          </div>
        </div>

        {variant === 'public' && (
          <div
            ref={sharePillRef}
            className="sg-proto-share-pill"
            onClick={(e) => {
              e.stopPropagation();
              if (onShareMoment) {
                const ev = event;
                handleSkip();
                onShareMoment(ev);
              }
            }}
          >
            <span className="text-left">
              <span className="block font-extrabold text-[15.5px] leading-tight text-white">{theme.shareTitle}</span>
              <span className="block text-[12.5px] font-bold text-[#a9bce0] mt-0.5">Poster ready — one tap</span>
            </span>
            <span className="ml-auto flex gap-2 flex-none">
              <span className="sg-proto-share-icon sg-proto-si-wa"><WaIcon /></span>
              <span className="sg-proto-share-icon sg-proto-si-ig"><IgIcon /></span>
              <span className="sg-proto-share-icon sg-proto-si-dl"><DlIcon /></span>
            </span>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default CelebrationStage;
