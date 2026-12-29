import React, { Suspense, useEffect, useRef, useState } from 'react';
import '../../styles/celebration-prototype.css';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { ALL_SPORTS_DEMO } from '../../lib/sportCelebrationSpecs.js';
import {
  getSportMomentConfig,
  runMultiSportCelebration,
} from '../../lib/multiSportCelebrationRunner.js';
import { FINALE_DEMO_BY_SPORT } from '../../lib/finaleData.js';
import { AfterMatchFinaleModal } from '../../components/animation/AfterMatchFinaleModal.js';

const SignatureAnimationsHub = React.lazy(() => import('../../components/animation/SignatureAnimationsHub.js'));
const AttentionTenHub = React.lazy(() => import('../../components/animation/AttentionTenHub.js'));
const MatchClocksHub = React.lazy(() => import('../../components/animation/MatchClocksHub.js'));
const AthleteProfileVisitHub = React.lazy(() => import('../../components/animation/AthleteProfileVisitModal.js'));

type HubTab = 'moments' | 'signatures' | 'attention' | 'clocks' | 'athletes';

type CoinPhase = 'call' | 'called' | 'spinning' | 'choice' | 'confirmed';
type CoinFace = 'heads' | 'tails';

function vibrate(pattern: number[]) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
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

export const CelebrationDemoPage: React.FC = () => {
  const [hubTab, setHubTab] = useState<HubTab>('moments');
  const [sportKey, setSportKey] = useState<string>('cricket');
  const [activeKind, setActiveKind] = useState<string | null>(null);
  const [coinPhase, setCoinPhase] = useState<CoinPhase>('call');
  const [coinCall, setCoinCall] = useState<CoinFace | null>(null);
  const [coinResult, setCoinResult] = useState<CoinFace | null>(null);
  const [coinWinner, setCoinWinner] = useState<'CSK' | 'RCB' | null>(null);
  const [coinChoice, setCoinChoice] = useState<'bat' | 'bowl' | null>(null);
  const [proofCode, setProofCode] = useState('SG-0000');
  const [tapHint, setTapHint] = useState('');
  const [finaleOpen, setFinaleOpen] = useState(false);

  const sportSpec = ALL_SPORTS_DEMO.find((s) => s.key === sportKey) || ALL_SPORTS_DEMO[0];

  const stageRef = useRef<HTMLElement | null>(null);
  const scorerRef = useRef<HTMLDivElement | null>(null);
  const momentsRef = useRef<HTMLDivElement | null>(null);
  const momentRef = useRef<HTMLElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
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
  const goalNetRef = useRef<HTMLDivElement | null>(null);
  const hoopRef = useRef<HTMLDivElement | null>(null);
  const courtNetRef = useRef<HTMLDivElement | null>(null);
  const raidCourtRef = useRef<HTMLDivElement | null>(null);
  const shuttleRef = useRef<HTMLDivElement | null>(null);
  const trackLinesRef = useRef<HTMLDivElement | null>(null);
  const finishTapeRef = useRef<HTMLDivElement | null>(null);
  const poolLanesRef = useRef<HTMLDivElement | null>(null);
  const chessBoardRef = useRef<HTMLDivElement | null>(null);
  const chessPieceRef = useRef<HTMLDivElement | null>(null);
  const impactRingRef = useRef<HTMLDivElement | null>(null);
  const confettiRef = useRef<HTMLDivElement | null>(null);
  const darkenRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const bigCountRef = useRef<HTMLDivElement | null>(null);
  const heroWordRef = useRef<HTMLHeadingElement | null>(null);
  const heroTamilRef = useRef<HTMLDivElement | null>(null);
  const dismissalRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);
  const scoreChipRef = useRef<HTMLDivElement | null>(null);
  const scoreNumRef = useRef<HTMLSpanElement | null>(null);
  const sharePillRef = useRef<HTMLDivElement | null>(null);

  // Coin toss refs
  const coinRef = useRef<HTMLDivElement | null>(null);
  const coinShadowRef = useRef<HTMLDivElement | null>(null);
  const landRingRef = useRef<HTMLDivElement | null>(null);
  const landRing2Ref = useRef<HTMLDivElement | null>(null);
  const coinStreaksRef = useRef<HTMLDivElement | null>(null);
  const shineFrontRef = useRef<HTMLSpanElement | null>(null);
  const shineBackRef = useRef<HTMLSpanElement | null>(null);
  const callBannerRef = useRef<HTMLDivElement | null>(null);
  const landedWordRef = useRef<HTMLDivElement | null>(null);
  const callPanelRef = useRef<HTMLElement | null>(null);
  const tossResultRef = useRef<HTMLDivElement | null>(null);
  const tossDetailRef = useRef<HTMLDivElement | null>(null);
  const proofRef = useRef<HTMLDivElement | null>(null);
  const choiceLabelRef = useRef<HTMLDivElement | null>(null);
  const choiceRowRef = useRef<HTMLDivElement | null>(null);
  const tossPosterRef = useRef<HTMLDivElement | null>(null);
  const posterActionsRef = useRef<HTMLDivElement | null>(null);

  const timersRef = useRef<number[]>([]);
  const animsRef = useRef<Animation[]>([]);
  const coinAnimsRef = useRef<Animation[]>([]);
  const rafsRef = useRef<number[]>([]);
  const finishingRef = useRef(false);
  const landedRef = useRef(false);
  const resultRef = useRef<CoinFace>('heads');
  const phaseRef = useRef<CoinPhase>('call');
  const lastBtnRef = useRef<HTMLButtonElement | null>(null);

  const isRM =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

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
  const clearAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    rafsRef.current.forEach((r) => window.cancelAnimationFrame(r));
    rafsRef.current = [];
    animsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    animsRef.current = [];
    coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    coinAnimsRef.current = [];
    if (confettiRef.current) confettiRef.current.innerHTML = '';
  };

  const spawnCoinConfetti = (colors: string[], count: number) => {
    if (isRM || !confettiRef.current) return;
    const h = stageRef.current?.clientHeight || 820;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'sg-proto-confetti';
      const size = 7 + Math.random() * 7;
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${size}px`;
      p.style.height = `${size * (0.45 + Math.random() * 0.9)}px`;
      p.style.background = colors[i % colors.length];
      if (Math.random() > 0.72) p.style.borderRadius = '50%';
      confettiRef.current.appendChild(p);
      runAnim(
        p,
        [
          { transform: 'translate3d(0,-6vh,0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${(Math.random() - 0.5) * 150}px,${h + 90}px,0) rotate(${(Math.random() - 0.5) * 900}deg)`, opacity: 0.9 },
        ],
        { duration: 1650 + Math.random() * 1050, delay: Math.random() * 380, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' }
      );
    }
  };

  const rise = (el: Element | null, delay: number, fromY = 30) => {
    runAnim(el, [{ transform: `translateY(${fromY}px)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], {
      duration: isRM ? 380 : 540, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both',
    });
  };

  const handleSelectSport = (nextKey: string) => {
    if (nextKey === sportKey || activeKind) return;
    vibrate([12]);
    setSportKey(nextKey);
    if (!isRM) {
      window.requestAnimationFrame(() => {
        if (scorerRef.current) {
          scorerRef.current.animate(
            [{ transform: 'translateY(-8px)', opacity: 0.4 }, { transform: 'translateY(0)', opacity: 1 }],
            { duration: 340, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
          );
        }
        if (momentsRef.current) {
          Array.from(momentsRef.current.children).forEach((child, idx) => {
            (child as HTMLElement).animate(
              [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
              { duration: 400, delay: idx * 65, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
            );
          });
        }
      });
    }
  };

  const finish = () => {
    if (finishingRef.current || !activeKind) return;
    finishingRef.current = true;
    const m = momentRef.current;
    const done = () => {
      clearAll();
      setActiveKind(null);
      setTapHint('');
      finishingRef.current = false;
      lastBtnRef.current?.focus({ preventScroll: true });
    };
    if (m && typeof m.animate === 'function') {
      const a = m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: isRM ? 160 : 250, easing: 'ease-out', fill: 'both' });
      animsRef.current.push(a);
      a.onfinish = done;
      later(done, 280);
    } else {
      done();
    }
  };

  const startCoinIdle = () => {
    coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    coinAnimsRef.current = [];
    if (!coinRef.current || !coinShadowRef.current) return;
    if (isRM) {
      coinAnimsRef.current.push(coinRef.current.animate([{ transform: 'translateY(24px) rotateX(0deg)' }], { duration: 1, fill: 'both' }));
      return;
    }
    coinAnimsRef.current.push(
      coinRef.current.animate(
        [{ transform: 'translateY(30px) rotateX(-9deg) rotateY(-7deg)' }, { transform: 'translateY(8px) rotateX(9deg) rotateY(7deg)' }],
        { duration: 1900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }
      )
    );
    coinAnimsRef.current.push(
      coinShadowRef.current.animate([{ transform: 'scale(1)', opacity: 0.85 }, { transform: 'scale(0.82)', opacity: 0.6 }], {
        duration: 1900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out',
      })
    );
    [shineFrontRef.current, shineBackRef.current].forEach((s, i) => {
      if (!s) return;
      coinAnimsRef.current.push(
        s.animate([{ transform: 'translateX(-170%) skewX(-18deg)' }, { transform: 'translateX(310%) skewX(-18deg)' }], {
          duration: 1100, delay: 500 + i * 2600, iterations: Infinity, easing: 'ease-in-out',
        })
      );
    });
  };

  const resetCoin = () => {
    landedRef.current = false;
    phaseRef.current = 'call';
    setCoinPhase('call');
    setCoinCall(null);
    setCoinResult(null);
    setCoinWinner(null);
    setCoinChoice(null);
    setTapHint('');
    later(() => {
      startCoinIdle();
      rise(callPanelRef.current, 120, 26);
    }, 30);
  };

  useEffect(() => {
    if (!activeKind) return;
    clearAll();
    finishingRef.current = false;

    if (activeKind === 'coin') {
      resetCoin();
      momentRef.current?.focus({ preventScroll: true });
      return clearAll;
    }

    const cfg = getSportMomentConfig(activeKind);
    setTapHint('Tap to skip');
    const defenders = raidCourtRef.current
      ? Array.from(raidCourtRef.current.querySelectorAll<HTMLElement>('.defender'))
      : [];

    runMultiSportCelebration(
      {
        stage: stageRef.current,
        shake: shakeRef.current,
        rays: raysRef.current,
        darken: darkenRef.current,
        flash: flashRef.current,
        ground: groundRef.current,
        rope: ropeRef.current,
        stumps: stumpsRef.current,
        s1: s1Ref.current,
        s2: s2Ref.current,
        s3: s3Ref.current,
        b1: b1Ref.current,
        b2: b2Ref.current,
        bat: batRef.current,
        ball: ballRef.current,
        ghosts: [ghost0Ref.current, ghost1Ref.current, ghost2Ref.current],
        goalNet: goalNetRef.current,
        hoop: hoopRef.current,
        courtNet: courtNetRef.current,
        raidCourt: raidCourtRef.current,
        defenders,
        shuttle: shuttleRef.current,
        trackLines: trackLinesRef.current,
        finishTape: finishTapeRef.current,
        poolLanes: poolLanesRef.current,
        chessBoard: chessBoardRef.current,
        chessPiece: chessPieceRef.current,
        impactRing: impactRingRef.current,
        confettiLayer: confettiRef.current,
        bigCount: bigCountRef.current,
        heroWord: heroWordRef.current,
        heroTamil: heroTamilRef.current,
        dismissal: dismissalRef.current,
        extras: null,
        player: playerRef.current,
        stats: statsRef.current,
        scoreChip: scoreChipRef.current,
        scoreNum: scoreNumRef.current,
        sharePill: sharePillRef.current,
      },
      {
        kind: activeKind,
        cfg,
        reducedMotion: isRM,
        milestoneTarget: activeKind === 'hundred' ? 100 : 50,
        onFinish: finish,
        later,
        anim: runAnim,
        rafPush: (id) => rafsRef.current.push(id),
        vibrate,
      }
    );

    momentRef.current?.focus({ preventScroll: true });
    return clearAll;
  }, [activeKind]);

  const landCoin = () => {
    if (landedRef.current) return;
    landedRef.current = true;
    vibrate([65, 30, 45]);
    if (isRM) return;
    [landRingRef.current, landRing2Ref.current].forEach((ring, i) => {
      runAnim(ring, [{ transform: 'scale(.35)', opacity: 0.9 }, { transform: 'scale(1.55)', opacity: 0 }], {
        duration: 760, delay: i * 190, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both',
      });
    });
    runAnim(flashRef.current, [{ opacity: 0 }, { opacity: 0.16, offset: 0.3 }, { opacity: 0 }], {
      duration: 300, easing: 'ease-out', fill: 'both',
    });
    runAnim(shakeRef.current, [
      { transform: 'translate(0,0)' },
      { transform: 'translate(-4px,3px)', offset: 0.3 },
      { transform: 'translate(3px,-2px)', offset: 0.6 },
      { transform: 'translate(0,0)' },
    ], { duration: 280, easing: 'ease-out', fill: 'both' });
  };

  const revealCoin = () => {
    if (phaseRef.current !== 'spinning') return;
    phaseRef.current = 'choice';
    setCoinPhase('choice');
    setTapHint('');
    landCoin();
    runAnim(callBannerRef.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'both' });
    runAnim(
      landedWordRef.current,
      isRM
        ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
        : [
            { transform: 'translateY(-30px) scale(2.1)', opacity: 0 },
            { transform: 'translateY(0) scale(.93)', opacity: 1, offset: 0.52 },
            { transform: 'translateY(-4px) scale(1.04)', opacity: 1, offset: 0.74 },
            { transform: 'translateY(0) scale(1)', opacity: 1 },
          ],
      { duration: isRM ? 400 : 540, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
    );
    runAnim(
      raysRef.current,
      [{ transform: 'scale(.6) rotate(0deg)', opacity: 0 }, { transform: 'scale(1.05) rotate(10deg)', opacity: 0.9, offset: 0.55 }, { transform: 'scale(1.12) rotate(20deg)', opacity: 0.7 }],
      { duration: 2300, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    later(() => spawnCoinConfetti(['#ffd60a', '#ffffff', '#22d3ee', '#00e5a0'], 44), isRM ? 80 : 220);
    later(() => {
      rise(tossResultRef.current, 60, 28);
      rise(tossDetailRef.current, 180, 18);
      rise(proofRef.current, 260, 14);
      rise(choiceLabelRef.current, 360, 16);
      rise(choiceRowRef.current, 460, 30);
    }, 60);
  };

  const makeCall = (face: CoinFace) => {
    if (phaseRef.current !== 'call') return;
    phaseRef.current = 'called';
    setCoinCall(face);
    setCoinPhase('called');
    vibrate([25]);

    later(() => {
      runAnim(
        callBannerRef.current,
        isRM
          ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [{ transform: 'translateY(-26px) scale(1.7)', opacity: 0 }, { transform: 'translateY(0) scale(.94)', opacity: 1, offset: 0.55 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 360 : 480, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    }, 20);

    coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    coinAnimsRef.current = [];
    if (coinRef.current) {
      coinAnimsRef.current.push(
        coinRef.current.animate(
          [{ transform: 'translateY(18px) scale(1) rotateX(0deg)' }, { transform: 'translateY(44px) scale(.94,.88) rotateX(0deg)', offset: 0.7 }, { transform: 'translateY(46px) scale(.93,.87) rotateX(0deg)' }],
          { duration: isRM ? 300 : 640, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }
        )
      );
    }

    later(() => {
      const res: CoinFace = Math.random() < 0.5 ? 'heads' : 'tails';
      const win: 'CSK' | 'RCB' = face === res ? 'CSK' : 'RCB';
      resultRef.current = res;
      setCoinResult(res);
      setCoinWinner(win);
      setProofCode(`SG-${Math.floor(1000 + Math.random() * 9000)}`);
      phaseRef.current = 'spinning';
      setCoinPhase('spinning');
      setTapHint('Tap to reveal');
      vibrate([35]);

      const duration = isRM ? 1150 : 3050;
      const total = (isRM ? 360 : 360 * 8) + (res === 'tails' ? 180 : 0);
      const stops: [number, number, number, number][] = isRM
        ? [[0, 46, 0, 0.95], [0.5, -70, 0.55, 1.03], [0.88, 34, 1, 1], [1, 30, 1, 1]]
        : [
            [0, 46, 0, 0.94], [0.07, -40, 0.1, 1.0], [0.22, -168, 0.34, 1.07],
            [0.42, -212, 0.56, 1.09], [0.6, -168, 0.74, 1.05], [0.76, -72, 0.9, 1.02],
            [0.88, 36, 1, 1.0], [0.93, -4, 1, 1.01], [0.97, 30, 1, 1.0], [1, 30, 1, 1.0],
          ];
      const frames: Keyframe[] = stops.map((s, i) => {
        const wobble = !isRM && i === stops.length - 3 ? 16 : !isRM && i === stops.length - 2 ? -7 : 0;
        const squash = !isRM && i === stops.length - 4 ? ' scale(1.07,.9)' : ` scale(${s[3]})`;
        return { transform: `translateY(${s[1]}px)${squash} rotateX(${total * s[2] + wobble}deg)`, offset: s[0] };
      });

      coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
      coinAnimsRef.current = [];
      if (coinRef.current) coinAnimsRef.current.push(coinRef.current.animate(frames, { duration, easing: 'linear', fill: 'both' }));
      if (coinShadowRef.current) {
        coinAnimsRef.current.push(
          coinShadowRef.current.animate(
            [
              { transform: 'scale(.95)', opacity: 0.85, offset: 0 },
              { transform: 'scale(.42)', opacity: 0.26, offset: 0.42 },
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
            { transform: 'translateY(30px) rotate(0deg)', opacity: 0 },
            { transform: 'translateY(-120px) rotate(130deg)', opacity: 0.85, offset: 0.3 },
            { transform: 'translateY(-190px) rotate(260deg)', opacity: 0.7, offset: 0.55 },
            { transform: 'translateY(-40px) rotate(360deg)', opacity: 0 },
          ],
          { duration: duration * 0.82, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'both' }
        );
        [shineFrontRef.current, shineBackRef.current].forEach((s) => {
          if (!s) return;
          coinAnimsRef.current.push(
            s.animate([{ transform: 'translateX(-170%) skewX(-18deg)' }, { transform: 'translateX(310%) skewX(-18deg)' }], {
              duration: 620, delay: 200, iterations: 4, easing: 'ease-in-out',
            })
          );
        });
      }
      later(landCoin, duration * 0.88);
      later(revealCoin, duration + 160);
    }, isRM ? 340 : 700);
  };

  const skipCoinSpin = () => {
    coinAnimsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    coinAnimsRef.current = [];
    const total = resultRef.current === 'tails' ? 180 : 0;
    if (coinRef.current) coinAnimsRef.current.push(coinRef.current.animate([{ transform: `translateY(30px) scale(1) rotateX(${total}deg)` }], { duration: 1, fill: 'both' }));
    if (coinShadowRef.current) coinAnimsRef.current.push(coinShadowRef.current.animate([{ transform: 'scale(1)', opacity: 0.88 }], { duration: 1, fill: 'both' }));
    revealCoin();
  };

  const choose = (choice: 'bat' | 'bowl') => {
    if (phaseRef.current !== 'choice') return;
    phaseRef.current = 'confirmed';
    setCoinChoice(choice);
    setCoinPhase('confirmed');
    vibrate([25, 40, 25]);
    later(() => {
      runAnim(
        tossPosterRef.current,
        [{ transform: 'translateY(44px) scale(.94)', opacity: 0 }, { transform: 'translateY(-5px) scale(1.015)', opacity: 1, offset: 0.7 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 400 : 600, delay: 120, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      rise(posterActionsRef.current, 420, 24);
    }, 40);
  };

  const handleMomentClick = () => {
    if (!activeKind || finishingRef.current) return;
    if (activeKind === 'coin') {
      if (phaseRef.current === 'spinning') { skipCoinSpin(); return; }
      if (phaseRef.current === 'call' || phaseRef.current === 'confirmed') { finish(); return; }
      return;
    }
    finish();
  };

  const openMoment = (kind: string, e: React.MouseEvent<HTMLButtonElement>) => {
    lastBtnRef.current = e.currentTarget;
    setActiveKind(kind);
  };

  const renderSportBtn = (spec: (typeof sportSpec.buttons)[number]) => (
    <button
      key={spec.kind}
      type="button"
      className={`sg-proto-btn ${spec.cls || ''}`}
      style={{
        ...(spec.bg ? { background: spec.bg } : {}),
        ...(spec.color ? { color: spec.color } : {}),
        ...(spec.border ? { border: spec.border } : {}),
      }}
      onClick={(e) => openMoment(spec.kind, e)}
      aria-label={`Play the ${spec.word.replace('!', '')} celebration`}
    >
      {spec.coin && <span className="sg-proto-mini-coin" aria-hidden="true">SG</span>}
      <span className={`sg-proto-word ${spec.word.length > 9 ? 'long' : ''}`}>{spec.word}</span>
      <span className="meta">
        <span className="tamil" lang="ta">{spec.tamil}</span>
        <span className="tag">{spec.tag}</span>
      </span>
    </button>
  );

  const activeCfg = activeKind && activeKind !== 'coin' ? getSportMomentConfig(activeKind) : null;

  return (
    <div
      className="min-h-dvh w-full flex items-center justify-center md:py-5"
      style={{
        background:
          'radial-gradient(900px 520px at 15% -10%, rgba(34,211,238,.20), transparent 60%), radial-gradient(820px 560px at 90% 110%, rgba(255,214,10,.14), transparent 60%), #040b1e',
      }}
    >
      <main ref={stageRef} className="sg-proto-stage">
        <section className={`sg-proto-home ${activeKind || finaleOpen ? 'is-hidden' : ''}`}>
          <div className="mb-2">
            <Link to="/matches" className="inline-flex items-center gap-1 text-xs font-bold text-[#a9bce0] hover:text-white">
              <ChevronLeft className="w-4 h-4" /> Back to Matches
            </Link>
          </div>

          {/* Hub Suite Switcher: keeps existing Moments/Toss/Finale untouched + adds all 4 new Prototype (3) suites */}
          <div className="flex gap-1 overflow-x-auto pb-2 mb-1 no-scrollbar" role="tablist" aria-label="Animation suites">
            {([
              { key: 'moments', label: 'Moments' },
              { key: 'signatures', label: 'Sig 74' },
              { key: 'attention', label: 'Top 10' },
              { key: 'clocks', label: 'Clocks' },
              { key: 'athletes', label: 'Athletes' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={hubTab === tab.key}
                onClick={() => setHubTab(tab.key)}
                className={`flex-none px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase border transition ${
                  hubTab === tab.key
                    ? 'bg-[#00e5a0] text-[#07122b] border-[#5cffd0]'
                    : 'bg-[#081634]/80 text-[#a9bce0] border-sky-200/25 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {hubTab !== 'moments' && (
            <div className="flex-1 overflow-y-auto pt-1 pb-4">
              <Suspense fallback={<div className="py-12 text-center text-xs font-bold text-[#a9bce0]">Loading animations…</div>}>
                {hubTab === 'signatures' && <SignatureAnimationsHub />}
                {hubTab === 'attention' && <AttentionTenHub />}
                {hubTab === 'clocks' && <MatchClocksHub />}
                {hubTab === 'athletes' && <AthleteProfileVisitHub />}
              </Suspense>
            </div>
          )}

          {hubTab === 'moments' && (<>
          <div ref={scorerRef} className="sg-proto-scorer">
            <span className="sg-proto-live-dot" aria-hidden="true" />
            <span>
              <span className="team-a">{sportSpec.scorerA}</span>{' '}
              <span className="vs">{sportSpec.scorerVs}</span>{' '}
              <span className="team-b">{sportSpec.scorerB}</span>
            </span>
            <span className="ov">{sportSpec.scorerOv}</span>
          </div>

          <h1 className="sg-proto-h1" style={{ fontSize: 'clamp(28px, 8.6cqw, 40px)', whiteSpace: 'nowrap', marginTop: 14 }}>
            Feel the <span className="speed-word">moment.</span>
          </h1>
          <p className="sg-proto-lede" style={{ margin: '5px 0 12px', fontSize: 14.5 }}>
            Every sport, same goosebumps. Tap a moment.
          </p>

          {/* All 12 Sports Tab Switcher */}
          <div className="sg-proto-sport-tabs" role="group" aria-label="Choose a sport">
            {ALL_SPORTS_DEMO.map((s) => (
              <button
                key={s.key}
                type="button"
                className="sg-proto-sport-tab"
                aria-pressed={sportKey === s.key}
                style={{ '--tab': s.dot } as React.CSSProperties}
                onClick={() => handleSelectSport(s.key)}
              >
                <span className="dot" aria-hidden="true" />
                {s.label}
              </button>
            ))}
          </div>

          {/* Dynamic sport moment buttons */}
          <div ref={momentsRef} className="sg-proto-moments">
            {sportSpec.buttons.length > 3 ? (
              <>
                {renderSportBtn(sportSpec.buttons[0])}
                <div className="sg-proto-btn-row">
                  {renderSportBtn(sportSpec.buttons[1])}
                  {renderSportBtn(sportSpec.buttons[2])}
                </div>
                {sportSpec.buttons.slice(3).map(renderSportBtn)}
              </>
            ) : (
              sportSpec.buttons.map(renderSportBtn)
            )}
          </div>

          <button
            type="button"
            className="sg-proto-finale-btn"
            aria-label="Play the after-match celebration with MVP player and scorecard download"
            onClick={(e) => {
              lastBtnRef.current = e.currentTarget;
              setFinaleOpen(true);
            }}
          >
            <span className="sg-proto-trophy-medal" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M5 3h14v2h3v3a5 5 0 0 1-5 5h-.42A6 6 0 0 1 13 16.92V19h4v2H7v-2h4v-2.08A6 6 0 0 1 7.42 13H7a5 5 0 0 1-5-5V5h3V3Zm0 4H4v1a3 3 0 0 0 3 3V7Zm14 0v4a3 3 0 0 0 3-3V7h-3Z" />
              </svg>
            </span>
            <span className="sg-proto-finale-copy">
              <span className="sg-proto-finale-title">After Match + MVP</span>
              <span className="sg-proto-finale-sub">
                <span lang="ta">வெற்றி!</span> • MVP points • Scorecard
              </span>
            </span>
          </button>

          <p className="sg-proto-footer-note">
            Match mudinjadhum MVP points calculation-oda, scorecard download-um — social media-la showcase panna ready.
          </p>
          </>)}
        </section>

        <AfterMatchFinaleModal
          open={finaleOpen}
          embedded
          data={FINALE_DEMO_BY_SPORT[sportKey] || FINALE_DEMO_BY_SPORT.cricket}
          onClose={() => {
            setFinaleOpen(false);
            lastBtnRef.current?.focus({ preventScroll: true });
          }}
        />

        {/* Full-screen moment takeover embedded inside phone stage */}
        {activeKind && (
          <section
            ref={momentRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Celebration moment. Tap to skip."
            data-kind={activeKind}
            onClick={handleMomentClick}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                handleMomentClick();
              }
            }}
            className="sg-proto-takeover sg-proto-takeover-embedded"
            style={
              {
                '--accent': activeCfg ? activeCfg.accent : '#ffc21c',
                '--accent-2': activeCfg ? activeCfg.accent2 : '#ffd60a',
              } as React.CSSProperties
            }
          >
            <div ref={shakeRef} className="sg-proto-shake">
              <div ref={raysRef} className="sg-proto-rays" aria-hidden="true" />
              <div ref={groundRef} className="sg-proto-ground" aria-hidden="true" />
              <div ref={ropeRef} className="sg-proto-rope" aria-hidden="true" />

              <div ref={stumpsRef} className="sg-proto-stumps" aria-hidden="true">
                <span ref={s1Ref} className="sg-proto-stump s1" />
                <span ref={s2Ref} className="sg-proto-stump s2" />
                <span ref={s3Ref} className="sg-proto-stump s3" />
                <span ref={b1Ref} className="sg-proto-bail b1" />
                <span ref={b2Ref} className="sg-proto-bail b2" />
              </div>

              <div ref={batRef} className="sg-proto-bat-wrap" aria-hidden="true">
                <span className="sg-proto-bat-blade" />
                <span className="sg-proto-bat-handle" />
              </div>

              <div ref={goalNetRef} className="sg-proto-goal-net" aria-hidden="true" />
              <div ref={hoopRef} className="sg-proto-hoop" aria-hidden="true">
                <span className="board" /><span className="net" /><span className="rim" />
              </div>
              <div ref={courtNetRef} className="sg-proto-court-net" aria-hidden="true" />
              <div ref={raidCourtRef} className="sg-proto-raid-court" aria-hidden="true">
                <span className="midline" /><span className="bonus-line" />
                <span className="defender" style={{ left: '58%', top: '26%' }} />
                <span className="defender" style={{ left: '70%', top: '42%' }} />
                <span className="defender" style={{ left: '60%', top: '58%' }} />
                <span className="defender" style={{ left: '80%', top: '32%' }} />
              </div>
              <div ref={trackLinesRef} className="sg-proto-track-lines" aria-hidden="true" />
              <div ref={finishTapeRef} className="sg-proto-finish-tape" aria-hidden="true" />
              <div ref={poolLanesRef} className="sg-proto-pool-lanes" aria-hidden="true" />
              <div ref={chessBoardRef} className="sg-proto-chess-board" aria-hidden="true" />
              <div ref={chessPieceRef} className="sg-proto-chess-piece" aria-hidden="true">♞</div>
              <div ref={impactRingRef} className="sg-proto-impact-ring" aria-hidden="true" />
              <div ref={shuttleRef} className="sg-proto-shuttle" aria-hidden="true">
                <span className="skirt" /><span className="cork" />
              </div>

              <div ref={ghost0Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
              <div ref={ghost1Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
              <div ref={ghost2Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
              <div ref={ballRef} className="sg-proto-ball" aria-hidden="true" />

              <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
              <div ref={darkenRef} className="sg-proto-darken" aria-hidden="true" />
              <div ref={flashRef} className="sg-proto-flash" aria-hidden="true" />

              {activeKind !== 'coin' && activeCfg && (
                <>
                  <div className="sg-proto-content">
                    {(activeKind === 'fifty' || activeKind === 'hattrick' || activeKind === 'hockeyhat' || activeKind === 'buzzer') && (
                      <div ref={bigCountRef} className="sg-proto-big-count">
                        {activeKind === 'buzzer' ? '3' : '0'}
                      </div>
                    )}
                    <h2 ref={heroWordRef} className="sg-proto-hero-word">
                      {activeCfg.hero}
                    </h2>
                    <div ref={heroTamilRef} className="sg-proto-hero-tamil" lang="ta">
                      {activeCfg.tamil}
                    </div>
                    {activeKind === 'wicket' && (
                      <div ref={dismissalRef} className="sg-proto-dismissal">
                        c &amp; b — caught and bowled
                      </div>
                    )}
                    <div ref={playerRef} className="sg-proto-player">{activeCfg.player}</div>
                    <div ref={statsRef} className="sg-proto-stats">{activeCfg.stats}</div>
                    <div ref={scoreChipRef} className="sg-proto-score-chip">
                      {activeCfg.chipBefore}
                      <span ref={scoreNumRef} className="num">{activeCfg.from}</span>
                      {activeCfg.chipAfter}
                    </div>
                  </div>

                  <div ref={sharePillRef} className="sg-proto-share-pill" aria-hidden="true">
                    <span className="text-left">
                      <span className="block font-extrabold text-[16px] leading-tight text-white">{activeCfg.share}</span>
                      <span className="block text-[12.5px] font-bold text-[#a9bce0] mt-0.5">Poster ready — one tap</span>
                    </span>
                    <span className="ml-auto flex gap-2 flex-none">
                      <span className="sg-proto-share-icon sg-proto-si-wa"><WaIcon /></span>
                      <span className="sg-proto-share-icon sg-proto-si-ig"><IgIcon /></span>
                      <span className="sg-proto-share-icon sg-proto-si-dl"><DlIcon /></span>
                    </span>
                  </div>
                </>
              )}

              {activeKind === 'coin' && (
                <div className="sg-proto-coin-scene">
                  <div className="sg-proto-floodlights" aria-hidden="true"><i /><i /></div>
                  <h2 className="sg-proto-coin-title">Coin toss</h2>
                  <div className="sg-proto-coin-tamil" lang="ta">டாஸ் போடலாமா?</div>

                  <div className="sg-proto-captains" aria-hidden="true">
                    <div className={`sg-proto-captain csk ${coinWinner ? (coinWinner === 'CSK' ? 'is-winner' : 'is-loser') : 'is-calling'}`}>
                      <span className="cap-badge">CSK</span>
                      <span>
                        <span className="cap-name">CSK</span>
                        <span className="cap-role">{coinWinner ? (coinWinner === 'CSK' ? 'Won the toss' : 'Lost the toss') : 'Captain calls'}</span>
                      </span>
                    </div>
                    <span className="sg-proto-vs-dot">VS</span>
                    <div className={`sg-proto-captain rcb ${coinWinner ? (coinWinner === 'RCB' ? 'is-winner' : 'is-loser') : ''}`}>
                      <span className="cap-badge">RCB</span>
                      <span>
                        <span className="cap-name">RCB</span>
                        <span className="cap-role">{coinWinner ? (coinWinner === 'RCB' ? 'Won the toss' : 'Lost the toss') : 'Waiting'}</span>
                      </span>
                    </div>
                  </div>

                  <div className="sg-proto-coin-stage">
                    <div className="sg-proto-pitch" aria-hidden="true" />
                    <div ref={coinShadowRef} className="sg-proto-coin-shadow" aria-hidden="true" />
                    <div ref={landRingRef} className="sg-proto-land-ring" aria-hidden="true" />
                    <div ref={landRing2Ref} className="sg-proto-land-ring" aria-hidden="true" />
                    <div ref={coinStreaksRef} className="sg-proto-coin-streaks" aria-hidden="true">
                      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                        <i key={deg} style={{ transform: `rotate(${deg}deg)` }} />
                      ))}
                    </div>

                    <div ref={coinRef} className="sg-proto-coin" aria-hidden="true">
                      <div className="sg-proto-coin-face front">
                        <span className="coin-brand">Sports Ghuru</span>
                        <svg className="coin-emblem" viewBox="0 0 100 62" aria-hidden="true">
                          <path d="M6 54 L14 16 L36 36 L50 8 L64 36 L86 16 L94 54 Z" fill="#7a5200" />
                          <rect x="6" y="54" width="88" height="7" rx="3.5" fill="#7a5200" />
                          <circle cx="14" cy="12" r="6" fill="#7a5200" />
                          <circle cx="50" cy="6" r="6" fill="#7a5200" />
                          <circle cx="86" cy="12" r="6" fill="#7a5200" />
                        </svg>
                        <span className="coin-word">Heads</span>
                        <span className="speed-lines"><i /><i /><i /></span>
                        <span ref={shineFrontRef} className="sg-proto-coin-shine" />
                      </div>
                      <div className="sg-proto-coin-face back">
                        <span className="coin-brand">Sports Ghuru</span>
                        <svg className="coin-emblem" viewBox="0 0 100 100" aria-hidden="true">
                          <circle cx="50" cy="50" r="42" fill="none" stroke="#dbe8ff" strokeWidth="7" />
                          <path d="M28 16 Q50 50 28 84" fill="none" stroke="#dbe8ff" strokeWidth="6" strokeDasharray="7 6" />
                          <path d="M72 16 Q50 50 72 84" fill="none" stroke="#dbe8ff" strokeWidth="6" strokeDasharray="7 6" />
                        </svg>
                        <span className="coin-word">Tails</span>
                        <span className="speed-lines"><i /><i /><i /></span>
                        <span ref={shineBackRef} className="sg-proto-coin-shine" />
                      </div>
                    </div>

                    <div ref={callBannerRef} className="sg-proto-call-banner" aria-hidden="true">
                      {coinCall && <>CSK calls <span className="call-face">{coinCall}!</span></>}
                    </div>
                    <div ref={landedWordRef} className={`sg-proto-landed-word ${coinResult === 'tails' ? 'is-tails' : ''}`} aria-hidden="true">
                      {coinResult ? `${coinResult}!` : ''}
                    </div>
                  </div>

                  <div className="sg-proto-coin-panel">
                    {(coinPhase === 'call' || coinPhase === 'called') && (
                      <section ref={callPanelRef}>
                        <div className="sg-proto-call-prompt"><span className="who">CSK captain</span> — call it!</div>
                        <div className="sg-proto-call-sub" lang="ta">ஹெட்ஸா, டெய்ல்ஸா?</div>
                        <div className="sg-proto-call-row">
                          <button
                            type="button"
                            disabled={coinPhase !== 'call'}
                            className={`sg-proto-call-btn sg-proto-call-heads ${coinCall === 'heads' ? 'is-picked' : coinCall ? 'is-dimmed' : ''}`}
                            onClick={(e) => { e.stopPropagation(); makeCall('heads'); }}
                          >
                            Heads<small lang="ta">கிரீடம்</small>
                          </button>
                          <button
                            type="button"
                            disabled={coinPhase !== 'call'}
                            className={`sg-proto-call-btn sg-proto-call-tails ${coinCall === 'tails' ? 'is-picked' : coinCall ? 'is-dimmed' : ''}`}
                            onClick={(e) => { e.stopPropagation(); makeCall('tails'); }}
                          >
                            Tails<small lang="ta">பந்து</small>
                          </button>
                        </div>
                      </section>
                    )}

                    {coinPhase === 'choice' && coinWinner && (
                      <section>
                        <div ref={tossResultRef} className="sg-proto-toss-result">
                          <span className={coinWinner === 'CSK' ? 'sg-proto-win-csk' : 'sg-proto-win-rcb'}>{coinWinner}</span> won the toss
                        </div>
                        <div ref={tossDetailRef} className="sg-proto-toss-detail">
                          Called <b>{coinCall}</b> • Landed <b>{coinResult}</b>{coinCall === coinResult ? ' — call correct!' : ' — call missed'}
                        </div>
                        <div ref={proofRef} className="sg-proto-proof">Proof code: {proofCode}</div>
                        <div ref={choiceLabelRef} className="sg-proto-choice-label">{coinWinner} elects to</div>
                        <div ref={choiceRowRef} className="sg-proto-choice-row">
                          <button type="button" className="sg-proto-choice-btn sg-proto-choice-bat" onClick={(e) => { e.stopPropagation(); choose('bat'); }}>
                            Bat first
                          </button>
                          <button type="button" className="sg-proto-choice-btn sg-proto-choice-bowl" onClick={(e) => { e.stopPropagation(); choose('bowl'); }}>
                            Bowl first
                          </button>
                        </div>
                      </section>
                    )}

                    {coinPhase === 'confirmed' && coinWinner && coinChoice && (
                      <section>
                        <div ref={tossPosterRef} className="sg-proto-toss-poster">
                          <div className="sg-proto-poster-kicker">Official toss result</div>
                          <div className="sg-proto-poster-line">
                            <span className={coinWinner === 'CSK' ? 'sg-proto-win-csk' : 'sg-proto-win-rcb'}>{coinWinner}</span> won the toss &amp; elected to {coinChoice} first
                          </div>
                          <div className="sg-proto-poster-meta">
                            Called {coinCall} • Landed {coinResult} • Proof {proofCode} • CSK vs RCB
                          </div>
                          <div className="sg-proto-poster-share">
                            <span className="share-label">Share toss poster</span>
                            <span className="sg-proto-share-icon sg-proto-si-wa"><WaIcon /></span>
                            <span className="sg-proto-share-icon sg-proto-si-ig"><IgIcon /></span>
                            <span className="sg-proto-share-icon sg-proto-si-dl"><DlIcon /></span>
                          </div>
                        </div>
                        <div ref={posterActionsRef} className="sg-proto-poster-actions">
                          <button type="button" className="sg-proto-poster-btn sg-proto-btn-again" onClick={(e) => { e.stopPropagation(); clearAll(); resetCoin(); }}>
                            Toss again
                          </button>
                          <button type="button" className="sg-proto-poster-btn sg-proto-btn-done" onClick={(e) => { e.stopPropagation(); finish(); }}>
                            Done
                          </button>
                        </div>
                      </section>
                    )}
                  </div>
                </div>
              )}

              {tapHint && <div className="sg-proto-tap-hint">{tapHint}</div>}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default CelebrationDemoPage;
