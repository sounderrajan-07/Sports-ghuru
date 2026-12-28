import {
  SPORT_MOMENT_CONFIGS,
  heroFontSizeFor,
  type SportMomentConfig,
} from './sportCelebrationSpecs.js';

export interface MultiSportPropRefs {
  stage: HTMLElement | null;
  shake: HTMLElement | null;
  rays: HTMLElement | null;
  darken: HTMLElement | null;
  flash: HTMLElement | null;
  ground: HTMLElement | null;
  rope: HTMLElement | null;
  stumps: HTMLElement | null;
  s1: HTMLElement | null;
  s2: HTMLElement | null;
  s3: HTMLElement | null;
  b1: HTMLElement | null;
  b2: HTMLElement | null;
  bat: HTMLElement | null;
  ball: HTMLElement | null;
  ghosts: (HTMLElement | null)[];
  goalNet: HTMLElement | null;
  hoop: HTMLElement | null;
  courtNet: HTMLElement | null;
  raidCourt: HTMLElement | null;
  defenders: HTMLElement[];
  shuttle: HTMLElement | null;
  trackLines: HTMLElement | null;
  finishTape: HTMLElement | null;
  poolLanes: HTMLElement | null;
  chessBoard: HTMLElement | null;
  chessPiece: HTMLElement | null;
  impactRing: HTMLElement | null;
  confettiLayer: HTMLElement | null;
  bigCount: HTMLElement | null;
  heroWord: HTMLElement | null;
  heroTamil: HTMLElement | null;
  dismissal: HTMLElement | null;
  extras: HTMLElement | null;
  player: HTMLElement | null;
  stats: HTMLElement | null;
  scoreChip: HTMLElement | null;
  scoreNum: HTMLElement | null;
  sharePill: HTMLElement | null;
}

export interface RunMomentOptions {
  kind: string;
  cfg: SportMomentConfig;
  reducedMotion: boolean;
  allowShake?: boolean;
  confettiCap?: number;
  speedScale?: number;
  scoreFrom?: number;
  scoreTo?: number;
  milestoneTarget?: number;
  showShare?: boolean;
  onImpact?: () => void;
  onFinish: () => void;
  later: (fn: () => void, ms: number) => number;
  anim: (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => Animation | null;
  rafPush: (id: number) => void;
  vibrate?: (pattern: number[]) => void;
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Shared WAAPI Choreography Engine for ALL 12 sports in Sports Ghuru.
 * Used identically by CelebrationStage (live matches) and CelebrationDemoPage (prototype showcase).
 */
export function runMultiSportCelebration(refs: MultiSportPropRefs, opts: RunMomentOptions) {
  const {
    kind,
    cfg,
    reducedMotion: RM,
    allowShake = true,
    confettiCap = cfg.confettiCount,
    speedScale = 1,
    scoreFrom = cfg.from,
    scoreTo = cfg.to,
    milestoneTarget = 50,
    showShare = true,
    onImpact,
    onFinish,
    later,
    anim,
    rafPush,
    vibrate,
  } = opts;

  const w = refs.stage?.clientWidth || window.innerWidth || 410;
  const h = refs.stage?.clientHeight || window.innerHeight || 820;
  const sc = (ms: number) => Math.round(ms * speedScale);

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
        el.textContent = String(Math.round(from + (to - from) * easeOut(p)));
        if (p < 1) rafPush(window.requestAnimationFrame(step));
      };
      rafPush(window.requestAnimationFrame(step));
    }, delay);
  };

  const confetti = (colors: string[], count: number) => {
    if (RM || !refs.confettiLayer || count <= 0) return;
    const total = Math.min(count, confettiCap);
    for (let i = 0; i < total; i++) {
      const p = document.createElement('span');
      p.className = 'sg-proto-confetti';
      const size = 7 + Math.random() * 7;
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${size}px`;
      p.style.height = `${size * (0.45 + Math.random() * 0.9)}px`;
      p.style.background = colors[i % colors.length];
      if (Math.random() > 0.72) p.style.borderRadius = '50%';
      refs.confettiLayer.appendChild(p);
      const drift = (Math.random() - 0.5) * 150;
      const spin = (Math.random() - 0.5) * 900;
      anim(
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

  const slam = (delay: number, confettiCount: number) => {
    anim(
      refs.rays,
      [
        { transform: 'scale(.55) rotate(0deg)', opacity: 0 },
        { transform: 'scale(1.04) rotate(9deg)', opacity: 0.95, offset: 0.55 },
        { transform: 'scale(1.12) rotate(20deg)', opacity: 0.75 },
      ],
      { duration: 2400, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );

    if (RM) {
      anim(
        refs.heroWord,
        [{ transform: 'scale(1.05)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 420, delay, easing: 'ease-out', fill: 'both' }
      );
    } else {
      anim(
        refs.heroWord,
        [
          { transform: 'translateY(-34px) scale(2.55)', opacity: 0 },
          { transform: 'translateY(0) scale(.93)', opacity: 1, offset: 0.52 },
          { transform: 'translateY(-5px) scale(1.045)', opacity: 1, offset: 0.74 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
        { duration: 560, delay, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      anim(refs.flash, [{ opacity: 0 }, { opacity: 0.34, offset: 0.3 }, { opacity: 0 }], {
        duration: 340, delay: delay + 120, easing: 'ease-out', fill: 'both',
      });
      if (allowShake) {
        anim(
          refs.shake,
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
    anim(
      refs.heroTamil,
      [
        { transform: 'translateY(18px) scale(.85)', opacity: 0 },
        { transform: 'translateY(0) scale(1)', opacity: 1 },
      ],
      { duration: 460, delay: delay + 190, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'both' }
    );
    later(() => {
      onImpact?.();
      vibrate?.(cfg.vibrate);
      confetti(cfg.confetti, confettiCount);
    }, delay + (RM ? 60 : 170));
  };

  const rise = (el: Element | null, delay: number, fromY = 30) => {
    anim(
      el,
      [{ transform: `translateY(${fromY}px)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
      { duration: RM ? 380 : 540, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
  };

  const settle = (delay: number) => {
    if (refs.dismissal) rise(refs.dismissal, delay - 60, 22);
    if (refs.extras) rise(refs.extras, delay - 30, 20);
    rise(refs.player, delay, 34);
    rise(refs.stats, delay + 110, 24);
    rise(refs.scoreChip, delay + 220, 24);
    countUp(refs.scoreNum, scoreFrom, scoreTo, 720, delay + 260);
  };

  const shareIn = (delay: number) => {
    if (!showShare) return;
    anim(
      refs.sharePill,
      [
        { transform: 'translateY(130%)', opacity: 0 },
        { transform: 'translateY(-6px)', opacity: 1, offset: 0.72 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: RM ? 380 : 620, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
  };

  const finishMoment = (slamDelay: number, confettiCount: number) => {
    slam(sc(slamDelay), confettiCount);
    settle(sc(slamDelay + 490));
    shareIn(sc(slamDelay + 1230));
    later(onFinish, sc(slamDelay + 2830));
  };

  const propIn = (el: Element | null, delay = 0) => {
    anim(
      el,
      [{ transform: 'translateY(26px) scale(.96)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
      { duration: RM ? 360 : 480, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
  };

  const ringAt = (delay: number, x: number, y: number) => {
    if (RM || !refs.impactRing) return;
    refs.impactRing.style.left = `${x}px`;
    refs.impactRing.style.top = `${y}px`;
    anim(
      refs.impactRing,
      [{ transform: 'scale(.25)', opacity: 0.95 }, { transform: 'scale(1.7)', opacity: 0 }],
      { duration: 680, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
  };

  const ballFlight = (frames: Keyframe[], duration: number, delay: number) => {
    anim(refs.ball, frames, { duration, delay, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' });
    if (RM) return;
    refs.ghosts.forEach((g, i) => {
      const gf: Keyframe[] = frames.map((f, idx) => ({
        transform: f.transform,
        opacity: idx === 0 || idx === frames.length - 1 ? 0 : 0.42 - i * 0.12,
        offset: f.offset,
      }));
      anim(g, gf, { duration, delay: delay + 55 * (i + 1), easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' });
    });
  };

  const hoopTarget = () => ({ x: w * 0.91 - 75, y: h * 0.13 + 96 });
  const rimShake = (delay: number) => {
    if (RM) return;
    anim(
      refs.hoop,
      [
        { transform: 'translateY(0) rotate(0deg)', opacity: 1 },
        { transform: 'translateY(7px) rotate(1.6deg)', opacity: 1, offset: 0.35 },
        { transform: 'translateY(-3px) rotate(-1deg)', opacity: 0.9, offset: 0.65 },
        { transform: 'translateY(0) rotate(0deg)', opacity: 0.6 },
      ],
      { duration: 780, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
  };

  // Set hero font size cleanly for long words
  if (refs.heroWord) {
    const fs = heroFontSizeFor(cfg.hero, kind === 'wicket');
    refs.heroWord.style.fontSize = fs || '';
  }

  // ---- Dispatch exact signature animation per moment ----
  if (kind === 'six' || kind === 'victory' || kind === 'serieswin' || kind === 'mvp') {
    anim(refs.darken, [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0 }], {
      duration: 700, easing: 'ease-out', fill: 'both',
    });
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.66}px) scale(.75)`, opacity: 0 },
        { transform: `translate(${w * 0.26}px,${h * 0.34}px) scale(1.05)`, opacity: 1, offset: 0.38 },
        { transform: `translate(${w * 0.58}px,${h * 0.15}px) scale(1.3)`, opacity: 1, offset: 0.68 },
        { transform: `translate(${w + 80}px,${h * 0.3}px) scale(1.45)`, opacity: 0 },
      ],
      RM ? 700 : 640, 20
    );
    slam(sc(270), cfg.confettiCount);
    settle(sc(760));
    shareIn(sc(1500));
    later(onFinish, sc(3100));
  } else if (kind === 'four') {
    const y = h * 0.63 - 17;
    anim(refs.ground, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'both' });
    ballFlight(
      [
        { transform: `translate(-70px,${y}px) scale(.9)`, opacity: 0 },
        { transform: `translate(${w * 0.3}px,${y - 16}px) scale(1)`, opacity: 1, offset: 0.34 },
        { transform: `translate(${w * 0.62}px,${y}px) scale(1.05)`, opacity: 1, offset: 0.64 },
        { transform: `translate(${w + 80}px,${y - 8}px) scale(1.1)`, opacity: 0 },
      ],
      RM ? 700 : 540, 10
    );
    anim(
      refs.rope,
      [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.55 }, { transform: 'scaleX(1)', opacity: 0.85 }],
      { duration: 900, delay: 300, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    slam(sc(430), cfg.confettiCount);
    settle(sc(880));
    shareIn(sc(1450));
    later(onFinish, sc(2700));
  } else if (kind === 'wicket' || kind === 'fivewicket') {
    anim(
      refs.stumps,
      [{ transform: 'translateY(46px) scale(.92)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
      { duration: 380, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.58}px) scale(.85)`, opacity: 0 },
        { transform: `translate(${w * 0.3}px,${h * 0.47}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${w / 2 - 17}px,${h * 0.3 + 66}px) scale(1.12)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${w / 2 + 60}px,${h * 0.3 + 30}px) scale(1)`, opacity: 0 },
      ],
      RM ? 650 : 560, 140
    );
    const hit = RM ? 620 : 640;
    const parts: [Element | null, string][] = [
      [refs.s2, 'translate(52px,-118px) rotate(138deg)'],
      [refs.s1, 'translate(-38px,14px) rotate(-52deg)'],
      [refs.s3, 'translate(44px,10px) rotate(46deg)'],
      [refs.b1, 'translate(-86px,-132px) rotate(-260deg)'],
      [refs.b2, 'translate(96px,-156px) rotate(320deg)'],
    ];
    parts.forEach(([el, tf]) => {
      anim(el, [{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 }, { transform: tf, opacity: RM ? 0.4 : 1 }], {
        duration: RM ? 500 : 780, delay: hit, easing: 'cubic-bezier(.18,.7,.3,1)', fill: 'both',
      });
    });
    anim(refs.stumps, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: hit + 760, easing: 'ease-out', fill: 'both' });
    slam(sc(hit + 90), cfg.confettiCount);
    settle(sc(hit + 560));
    shareIn(sc(1750));
    later(onFinish, sc(3300));
  } else if (kind === 'fifty' || kind === 'hundred') {
    if (refs.bigCount) refs.bigCount.textContent = '0';
    anim(
      refs.bat,
      [
        { transform: 'translateY(70px) rotate(26deg)', opacity: 0 },
        { transform: 'translateY(0) rotate(-14deg)', opacity: 0.95, offset: 0.62 },
        { transform: 'translateY(-16px) rotate(-34deg)', opacity: 0.95 },
      ],
      { duration: RM ? 700 : 1250, delay: 120, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    anim(
      refs.bigCount,
      [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.3 }, { transform: 'scale(.72)', opacity: 1 }],
      { duration: 1250, delay: 60, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    countUp(refs.bigCount, 0, milestoneTarget, RM ? 500 : 950, 140);
    slam(sc(1120), cfg.confettiCount);
    settle(sc(1620));
    shareIn(sc(2150));
    later(onFinish, sc(3800));
  } else if (kind === 'goal' || kind === 'hockeygoal') {
    propIn(refs.goalNet, 0);
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.58}px) scale(.9) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.34}px,${h * 0.44}px) scale(1.05) rotate(220deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${w * 0.78}px,${h * 0.36}px) scale(1.12) rotate(430deg)`, opacity: 1, offset: 0.82 },
        { transform: `translate(${w * 0.84}px,${h * 0.42}px) scale(1.05) rotate(470deg)`, opacity: 0.9 },
      ],
      RM ? 700 : 620, 60
    );
    anim(
      refs.goalNet,
      [
        { transform: 'scaleX(1)', opacity: 1 },
        { transform: 'scaleX(1.14) skewY(2deg)', opacity: 1, offset: 0.35 },
        { transform: 'scaleX(.97)', opacity: 1, offset: 0.65 },
        { transform: 'scaleX(1)', opacity: 0.55 },
      ],
      { duration: 900, delay: RM ? 640 : 560, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    ringAt(560, w * 0.82, h * 0.4);
    finishMoment(600, cfg.confettiCount);
  } else if (kind === 'hattrick' || kind === 'hockeyhat') {
    if (refs.bigCount) refs.bigCount.textContent = '0';
    propIn(refs.goalNet, 500);
    anim(
      refs.bigCount,
      [
        { transform: 'scale(.6)', opacity: 0 },
        { transform: 'scale(1.06)', opacity: 1, offset: 0.28 },
        { transform: 'scale(.94)', opacity: 1, offset: 0.52 },
        { transform: 'scale(1.06)', opacity: 1, offset: 0.76 },
        { transform: 'scale(.72)', opacity: 1 },
      ],
      { duration: 1250, delay: 60, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    countUp(refs.bigCount, 0, 3, RM ? 500 : 950, 140);
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.56}px) scale(.9) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.4}px,${h * 0.4}px) scale(1.05) rotate(260deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${w * 0.8}px,${h * 0.38}px) scale(1.1) rotate(480deg)`, opacity: 0.9 },
      ],
      RM ? 650 : 560, 760
    );
    finishMoment(1240, cfg.confettiCount);
  } else if (kind === 'saved' || kind === 'hockeysaved') {
    propIn(refs.goalNet, 0);
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.52}px) scale(.9) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.42}px,${h * 0.4}px) scale(1.08) rotate(240deg)`, opacity: 1, offset: 0.42 },
        { transform: `translate(${w * 0.68}px,${h * 0.34}px) scale(1.15) rotate(380deg)`, opacity: 1, offset: 0.66 },
        { transform: `translate(${w * 0.52}px,${h * 0.1}px) scale(1.05) rotate(300deg)`, opacity: 1, offset: 0.88 },
        { transform: `translate(${w * 0.44}px,-80px) scale(.95) rotate(260deg)`, opacity: 0 },
      ],
      RM ? 800 : 780, 40
    );
    ringAt(520, w * 0.7, h * 0.35);
    finishMoment(620, cfg.confettiCount);
  } else if (kind === 'raid') {
    propIn(refs.raidCourt, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.06}px,${h * 0.48}px) scale(.95)`, opacity: 0 },
        { transform: `translate(${w * 0.56}px,${h * 0.25}px) scale(1.1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${w * 0.68}px,${h * 0.41}px) scale(1.1)`, opacity: 1, offset: 0.48 },
        { transform: `translate(${w * 0.78}px,${h * 0.31}px) scale(1.15)`, opacity: 1, offset: 0.64 },
        { transform: `translate(${w * 0.3}px,${h * 0.44}px) scale(1.05)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${w * 0.24}px,${h * 0.44}px) scale(1)`, opacity: 0 },
      ],
      RM ? 900 : 1150, 80
    );
    refs.defenders.forEach((d, i) => {
      if (i === 2) return;
      anim(d, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0.25 }], {
        duration: 520, delay: 380 + i * 190, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both',
      });
    });
    finishMoment(1120, cfg.confettiCount);
  } else if (kind === 'tackle') {
    propIn(refs.raidCourt, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.06}px,${h * 0.46}px) scale(.95)`, opacity: 0 },
        { transform: `translate(${w * 0.5}px,${h * 0.38}px) scale(1.12)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${w * 0.5 - 12}px,${h * 0.38 + 8}px) scale(1.05)`, opacity: 1, offset: 0.58 },
        { transform: `translate(${w * 0.5 + 10}px,${h * 0.38 - 6}px) scale(1.05)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${w * 0.5}px,${h * 0.38}px) scale(.9)`, opacity: 0 },
      ],
      RM ? 850 : 950, 60
    );
    const converge = ['translate(-14px,64px)', 'translate(-52px,4px)', 'translate(-8px,-58px)', 'translate(-96px,42px)'];
    refs.defenders.forEach((d, i) => {
      anim(d, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `${converge[i] || 'translate(0,0)'} scale(1.18)`, opacity: 1 }], {
        duration: RM ? 500 : 620, delay: 330 + i * 60, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both',
      });
    });
    ringAt(560, w * 0.52, h * 0.4);
    finishMoment(760, cfg.confettiCount);
  } else if (kind === 'allout') {
    propIn(refs.raidCourt, 0);
    refs.defenders.forEach((d, i) => {
      anim(
        d,
        [
          { transform: 'translateY(0) scale(1)', opacity: 1 },
          { transform: 'translateY(-34px) scale(1.25)', opacity: 1, offset: 0.4 },
          { transform: 'translateY(90px) scale(.8)', opacity: 0 },
        ],
        { duration: RM ? 600 : 820, delay: 160 + i * 170, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }
      );
    });
    finishMoment(880, cfg.confettiCount);
  } else if (kind === 'smash') {
    propIn(refs.courtNet, 0);
    anim(
      refs.shuttle,
      [
        { transform: `translate(${w * 0.14}px,${h * 0.12}px) rotate(38deg) scale(.9)`, opacity: 0 },
        { transform: `translate(${w * 0.3}px,${h * 0.16}px) rotate(52deg) scale(1)`, opacity: 1, offset: 0.34 },
        { transform: `translate(${w * 0.62}px,${h * 0.52}px) rotate(64deg) scale(1.15)`, opacity: 1, offset: 0.78 },
        { transform: `translate(${w * 0.7}px,${h * 0.6}px) rotate(70deg) scale(1.05)`, opacity: 0 },
      ],
      { duration: RM ? 750 : 640, delay: 60, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }
    );
    ringAt(520, w * 0.66, h * 0.56);
    finishMoment(580, cfg.confettiCount);
  } else if (kind === 'matchpoint' || kind === 'comeback') {
    propIn(refs.courtNet, 0);
    anim(
      refs.shuttle,
      [
        { transform: `translate(${w * 0.08}px,${h * 0.34}px) rotate(-46deg)`, opacity: 0 },
        { transform: `translate(${w * 0.42}px,${h * 0.14}px) rotate(8deg)`, opacity: 1, offset: 0.26 },
        { transform: `translate(${w * 0.78}px,${h * 0.36}px) rotate(52deg)`, opacity: 1, offset: 0.48 },
        { transform: `translate(${w * 0.44}px,${h * 0.12}px) rotate(-8deg)`, opacity: 1, offset: 0.72 },
        { transform: `translate(${w * 0.14}px,${h * 0.56}px) rotate(-58deg) scale(1.12)`, opacity: 1, offset: 0.94 },
        { transform: `translate(${w * 0.12}px,${h * 0.62}px) rotate(-60deg)`, opacity: 0 },
      ],
      { duration: RM ? 1100 : 1250, delay: 60, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }
    );
    ringAt(1150, w * 0.16, h * 0.58);
    finishMoment(1240, cfg.confettiCount);
  } else if (kind === 'spike' || kind === 'ttsmash') {
    propIn(refs.courtNet, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.16}px,${h * 0.34}px) scale(.95) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.3}px,${h * 0.13}px) scale(1.05) rotate(90deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${w * 0.62}px,${h * 0.56}px) scale(1.18) rotate(190deg)`, opacity: 1, offset: 0.8 },
        { transform: `translate(${w * 0.72}px,${h * 0.44}px) scale(1.05) rotate(250deg)`, opacity: 0 },
      ],
      RM ? 800 : 720, 60
    );
    ringAt(600, w * 0.64, h * 0.58);
    finishMoment(660, cfg.confettiCount);
  } else if (kind === 'ace' || kind === 'tennisace') {
    propIn(refs.courtNet, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.06}px,${h * 0.3}px) scale(.95) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.44}px,${h * 0.16}px) scale(1.05) rotate(160deg)`, opacity: 1, offset: 0.44 },
        { transform: `translate(${w * 0.8}px,${h * 0.58}px) scale(1.15) rotate(330deg)`, opacity: 1, offset: 0.86 },
        { transform: `translate(${w * 0.86}px,${h * 0.48}px) scale(1.02) rotate(390deg)`, opacity: 0 },
      ],
      RM ? 850 : 760, 60
    );
    ringAt(680, w * 0.82, h * 0.6);
    finishMoment(740, cfg.confettiCount);
  } else if (kind === 'block') {
    propIn(refs.courtNet, 0);
    ballFlight(
      [
        { transform: `translate(${w + 60}px,${h * 0.2}px) scale(.95) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.56}px,${h * 0.36}px) scale(1.14) rotate(-160deg)`, opacity: 1, offset: 0.52 },
        { transform: `translate(${w * 0.66}px,${h * 0.52}px) scale(1.05) rotate(-120deg)`, opacity: 1, offset: 0.8 },
        { transform: `translate(${w * 0.7}px,${h * 0.62}px) scale(.98) rotate(-100deg)`, opacity: 0 },
      ],
      RM ? 800 : 720, 60
    );
    ringAt(400, w * 0.58, h * 0.4);
    finishMoment(540, cfg.confettiCount);
  } else if (kind === 'dunk') {
    const t = hoopTarget();
    propIn(refs.hoop, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.08}px,${h * 0.52}px) scale(.95) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.42}px,${h * 0.2}px) scale(1.12) rotate(140deg)`, opacity: 1, offset: 0.44 },
        { transform: `translate(${t.x - 17}px,${t.y - 52}px) scale(1.2) rotate(230deg)`, opacity: 1, offset: 0.72 },
        { transform: `translate(${t.x - 17}px,${t.y + 66}px) scale(1.08) rotate(280deg)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${t.x - 17}px,${t.y + 120}px) scale(1) rotate(310deg)`, opacity: 0 },
      ],
      RM ? 850 : 780, 60
    );
    rimShake(RM ? 700 : 620);
    ringAt(620, t.x, t.y + 8);
    finishMoment(700, cfg.confettiCount);
  } else if (kind === 'three') {
    const t = hoopTarget();
    propIn(refs.hoop, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.04}px,${h * 0.5}px) scale(.9) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.36}px,${h * 0.1}px) scale(1.05) rotate(220deg)`, opacity: 1, offset: 0.46 },
        { transform: `translate(${t.x - 17}px,${t.y - 34}px) scale(1.1) rotate(430deg)`, opacity: 1, offset: 0.8 },
        { transform: `translate(${t.x - 17}px,${t.y + 74}px) scale(1.02) rotate(490deg)`, opacity: 0.9 },
      ],
      RM ? 950 : 880, 60
    );
    rimShake(RM ? 860 : 780);
    finishMoment(860, cfg.confettiCount);
  } else if (kind === 'buzzer') {
    const t = hoopTarget();
    if (refs.bigCount) refs.bigCount.textContent = '3';
    anim(refs.darken, [{ opacity: 0 }, { opacity: 0.5, offset: 0.45 }, { opacity: 0 }], {
      duration: 1500, easing: 'ease-out', fill: 'both',
    });
    anim(
      refs.bigCount,
      [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.2 }, { transform: 'scale(.78)', opacity: 0.95 }],
      { duration: 1250, delay: 40, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    later(() => { if (refs.bigCount) refs.bigCount.textContent = '2'; vibrate?.([20]); }, 430);
    later(() => { if (refs.bigCount) refs.bigCount.textContent = '1'; vibrate?.([20]); }, 800);
    later(() => { if (refs.bigCount) refs.bigCount.textContent = '0'; }, 1170);
    propIn(refs.hoop, 250);
    ballFlight(
      [
        { transform: `translate(${w * 0.06}px,${h * 0.54}px) scale(.9) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.34}px,${h * 0.12}px) scale(1.05) rotate(200deg)`, opacity: 1, offset: 0.42 },
        { transform: `translate(${w * 0.62}px,${h * 0.08}px) scale(1.1) rotate(360deg)`, opacity: 1, offset: 0.68 },
        { transform: `translate(${t.x - 17}px,${t.y - 30}px) scale(1.12) rotate(500deg)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${t.x - 17}px,${t.y + 80}px) scale(1.02) rotate(550deg)`, opacity: 0.9 },
      ],
      RM ? 1200 : 1350, 300
    );
    rimShake(RM ? 1400 : 1560);
    finishMoment(1640, cfg.confettiCount);
  } else if (kind === 'tennisbreak' || kind === 'tennismatch' || kind === 'ttdeuce' || kind === 'ttmatch') {
    const s = kind === 'ttdeuce' || kind === 'ttmatch' ? 0.62 : 1;
    propIn(refs.courtNet, 0);
    ballFlight(
      [
        { transform: `translate(${w * 0.06}px,${h * 0.36}px) scale(${0.95 * s}) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${w * 0.42}px,${h * 0.15}px) scale(${1.05 * s}) rotate(200deg)`, opacity: 1, offset: 0.26 },
        { transform: `translate(${w * 0.8}px,${h * 0.38}px) scale(${1.05 * s}) rotate(390deg)`, opacity: 1, offset: 0.48 },
        { transform: `translate(${w * 0.44}px,${h * 0.13}px) scale(${1.1 * s}) rotate(580deg)`, opacity: 1, offset: 0.72 },
        { transform: `translate(${w * 0.12}px,${h * 0.58}px) scale(${1.15 * s}) rotate(760deg)`, opacity: 1, offset: 0.94 },
        { transform: `translate(${w * 0.1}px,${h * 0.64}px) scale(${s}) rotate(790deg)`, opacity: 0 },
      ],
      RM ? 1100 : 1250, 60
    );
    ringAt(1150, w * 0.14, h * 0.6);
    finishMoment(1240, cfg.confettiCount);
  } else if (kind === 'athgold' || kind === 'athrecord' || kind === 'athphoto') {
    propIn(refs.trackLines, 0);
    propIn(refs.finishTape, 120);
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.42}px) scale(1.15)`, opacity: 0 },
        { transform: `translate(${w * 0.3}px,${h * 0.4}px) scale(1.2)`, opacity: 1, offset: 0.34 },
        { transform: `translate(${w * 0.62}px,${h * 0.42}px) scale(1.25)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${w * 0.8}px,${h * 0.4}px) scale(1.2)`, opacity: 1, offset: 0.84 },
        { transform: `translate(${w + 70}px,${h * 0.42}px) scale(1.1)`, opacity: 0 },
      ],
      RM ? 950 : 880, 60
    );
    anim(
      refs.finishTape,
      [
        { transform: 'rotate(0deg) scaleY(1)', opacity: 1 },
        { transform: 'rotate(24deg) scaleY(.92)', opacity: 1, offset: 0.4 },
        { transform: 'rotate(52deg) scaleY(.8)', opacity: 0 },
      ],
      { duration: 700, delay: RM ? 760 : 700, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    ringAt(720, w * 0.74, h * 0.42);
    finishMoment(800, cfg.confettiCount);
  } else if (kind === 'swimgold' || kind === 'swimrecord' || kind === 'swimtouch') {
    propIn(refs.poolLanes, 0);
    ballFlight(
      [
        { transform: `translate(-70px,${h * 0.46}px) scale(1.1)`, opacity: 0 },
        { transform: `translate(${w * 0.24}px,${h * 0.42}px) scale(1.15)`, opacity: 1, offset: 0.26 },
        { transform: `translate(${w * 0.48}px,${h * 0.47}px) scale(1.15)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${w * 0.7}px,${h * 0.42}px) scale(1.2)`, opacity: 1, offset: 0.74 },
        { transform: `translate(${w * 0.88}px,${h * 0.45}px) scale(1.15)`, opacity: 1, offset: 0.94 },
        { transform: `translate(${w * 0.92}px,${h * 0.45}px) scale(1.05)`, opacity: 0 },
      ],
      RM ? 1100 : 1150, 60
    );
    ringAt(500, w * 0.34, h * 0.46);
    later(() => ringAt(0, w * 0.88, h * 0.46), RM ? 950 : 1020);
    finishMoment(1120, cfg.confettiCount);
  } else if (kind === 'checkmate' || kind === 'check' || kind === 'brilliant') {
    if (refs.chessPiece) refs.chessPiece.textContent = cfg.piece || '♞';
    anim(
      refs.chessBoard,
      [
        { transform: 'perspective(700px) rotateX(52deg) translateY(50px)', opacity: 0 },
        { transform: 'perspective(700px) rotateX(38deg) translateY(0)', opacity: 0.9 },
      ],
      { duration: RM ? 500 : 700, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
    );
    anim(
      refs.chessPiece,
      RM
        ? [{ transform: 'translateX(-50%) scale(.9)', opacity: 0 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }]
        : [
            { transform: 'translate(-160%,-30px) rotate(-14deg) scale(.8)', opacity: 0 },
            { transform: 'translate(-95%,-88px) rotate(8deg) scale(1.05)', opacity: 1, offset: 0.42 },
            { transform: 'translate(-50%,0) rotate(0deg) scale(1.12)', opacity: 1, offset: 0.72 },
            { transform: 'translate(-50%,-16px) scale(1.04)', opacity: 1, offset: 0.88 },
            { transform: 'translate(-50%,0) scale(1)', opacity: 0.92 },
          ],
      { duration: RM ? 600 : 860, delay: 120, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' }
    );
    ringAt(720, w * 0.5, h * 0.42);
    finishMoment(820, cfg.confettiCount);
  } else {
    finishMoment(270, cfg.confettiCount);
  }
}

export function getSportMomentConfig(kind: string): SportMomentConfig {
  return SPORT_MOMENT_CONFIGS[kind] || SPORT_MOMENT_CONFIGS.six;
}
