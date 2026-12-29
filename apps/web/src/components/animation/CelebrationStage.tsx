import React, { useEffect, useRef, useState } from 'react';
import { usePreferences } from '../../context/PreferencesContext.js';
import '../../styles/celebration-prototype.css';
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
import { resolveKindForEvent } from '../../lib/sportCelebrationSpecs.js';
import {
  getSportMomentConfig,
  runMultiSportCelebration,
} from '../../lib/multiSportCelebrationRunner.js';

interface CelebrationStageProps {
  event: CelebrationEventPayload | null;
  variant: CelebrationVariant;
  onComplete: () => void;
  onShareMoment?: (event: CelebrationEventPayload) => void;
}

function playOptionalTone(enabled: boolean, isWicketOrDefense: boolean) {
  if (!enabled) return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isWicketOrDefense ? [392, 294] : [523.25, 659.25];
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
 * Unified Live Celebration Stage for ALL 12 Sports.
 * Uses the exact shared WAAPI choreography engine from the prototype;
 * preserves queue dedup, Full/Subtle/Off, data-saver, sound-off default, focus restore, and <300ms skip.
 */
export const CelebrationStage: React.FC<CelebrationStageProps> = ({
  event,
  variant,
  onComplete,
  onShareMoment,
}) => {
  const prefs = usePreferences();
  const [settings, setSettings] = useState<CelebrationSettings>(() => ({
    ...loadCelebrationSettings(),
    intensity: prefs.animationIntensity,
    soundEnabled: prefs.soundEnabled,
    hapticsEnabled: prefs.hapticsEnabled,
    reducedMotionMode: prefs.reducedMotionMode,
  }));
  const [lang, setLang] = useState<'en' | 'ta'>(prefs.language === 'ta' ? 'ta' : 'en');
  const [showSettings, setShowSettings] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const darkenRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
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
  const kind = resolveKindForEvent(evType, event?.sport);
  const cfg = getSportMomentConfig(kind);
  const isWicket = evType === 'WICKET';
  const isMaiden = evType === 'MAIDEN';
  const isMilestone = evType === 'FIFTY' || evType === 'HUNDRED';
  const isHatTrickCount = evType === 'HAT_TRICK' && (kind === 'hattrick' || kind === 'hockeyhat');
  const isBuzzer = kind === 'buzzer';
  const isBigCount = isMilestone || isHatTrickCount || isBuzzer;
  const isFiveFor = evType === 'FIVE_WICKET';
  const isHatTrick = evType === 'HAT_TRICK';
  const isWin = evType === 'MATCH_WIN' || evType === 'SERIES_WIN';
  const isMvp = evType === 'MVP_ANNOUNCED';
  const isCricket = !event?.sport || /cricket/i.test(event.sport);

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

    if (isMaiden || effectiveIntensity === 'Subtle') {
      timersRef.current.push(window.setTimeout(handleSkip, isMaiden ? 1400 : 1800));
      return cleanupAnimations;
    }

    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(fn, ms);
      timersRef.current.push(t);
      return t;
    };
    const anim = (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
      const a = (el as HTMLElement).animate(frames, opts);
      animsRef.current.push(a);
      return a;
    };

    // Frame-rate guard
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

    const defenders = raidCourtRef.current
      ? Array.from(raidCourtRef.current.querySelectorAll<HTMLElement>('.defender'))
      : [];

    const runsBefore = Number(event.teamScoreBefore ?? event.teamScoreAfter ?? 0);
    const runsAfter = Number(event.teamScoreAfter ?? runsBefore);

    runMultiSportCelebration(
      {
        stage: rootRef.current,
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
        extras: extrasRef.current,
        player: playerRef.current,
        stats: statsRef.current,
        scoreChip: scoreChipRef.current,
        scoreNum: scoreNumRef.current,
        sharePill: sharePillRef.current,
      },
      {
        kind,
        cfg,
        reducedMotion,
        allowShake: tier !== 'low',
        confettiCap: tier === 'low' ? 0 : PARTICLE_BUDGET_BY_TIER[tier],
        speedScale: variant === 'scorer' ? 0.78 : 1,
        scoreFrom: runsBefore,
        scoreTo: runsAfter,
        milestoneTarget: event.milestoneCountTarget || (evType === 'HUNDRED' ? 100 : 50),
        showShare: variant === 'public',
        onImpact: () => playOptionalTone(settings.soundEnabled, isWicket || kind === 'tackle' || kind === 'block' || kind === 'saved'),
        onFinish: handleSkip,
        later,
        anim,
        rafPush: (id) => rafsRef.current.push(id),
        vibrate: (pat) => {
          if (settings.hapticsEnabled && !reducedMotion && tier !== 'low' && navigator.vibrate) {
            try { navigator.vibrate(pat); } catch {}
          }
        },
      }
    );

    rootRef.current?.focus({ preventScroll: true });
    return cleanupAnimations;
  }, [event?.eventId]);

  if (!event || typeof document === 'undefined' || effectiveIntensity === 'Off') return null;

  const updateSetting = <K extends keyof CelebrationSettings>(key: K, value: CelebrationSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveCelebrationSettings(next);
  };

  if (isMaiden || effectiveIntensity === 'Subtle') {
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        onClick={handleSkip}
        className="fixed top-4 inset-x-3 mx-auto max-w-md z-[9999] rounded-2xl border px-4 py-3 shadow-2xl flex items-center justify-between gap-3 cursor-pointer"
        style={{
          backgroundColor: '#07122b',
          borderColor: cfg.accent,
          opacity: isExiting ? 0 : 1,
          transition: `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`,
        }}
      >
        <div className="min-w-0">
          <div className="text-lg font-black leading-none uppercase" style={{ color: cfg.accent, fontFamily: 'var(--sgp-display)' }}>
            {lang === 'ta' ? cfg.tamil : cfg.hero}
          </div>
          <div className="text-xs font-bold text-white mt-1 break-words">
            {event.playerName}
            {isWicket && event.dismissalText ? ` · ${lang === 'ta' ? event.dismissalTextTa || event.dismissalText : event.dismissalText}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-sm font-black" style={{ color: '#00e5a0' }}>
            {event.teamScoreAfter ?? 0}{isCricket ? `/${event.wicketsAfter ?? 0}` : ''}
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
    : event.playerScore || event.resultSummary || cfg.stats;

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-label={`${cfg.hero} ${event.playerName}. Tap to skip.`}
      data-kind={kind}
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
          '--accent': cfg.accent,
          '--accent-2': cfg.accent2,
          ...(variant === 'broadcast' ? { background: 'transparent' } : {}),
        } as React.CSSProperties
      }
    >
      <div ref={shakeRef} className="sg-proto-shake">
        <div ref={raysRef} className="sg-proto-rays" aria-hidden="true" />
        <div ref={groundRef} className="sg-proto-ground" aria-hidden="true" />
        <div ref={ropeRef} className="sg-proto-rope" aria-hidden="true" />

        {/* Cricket stumps & bat */}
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

        {/* Multi-sport props */}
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

        {/* Ball + 3 comet ghost trails */}
        <div ref={ghost0Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ghost1Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ghost2Ref} className="sg-proto-ball-ghost" aria-hidden="true" />
        <div ref={ballRef} className="sg-proto-ball" aria-hidden="true" />

        <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
        <div ref={darkenRef} className="sg-proto-darken" aria-hidden="true" />
        <div ref={flashRef} className="sg-proto-flash" aria-hidden="true" />

        {/* Top controls */}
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
          {isBigCount && (
            <div ref={bigCountRef} className="sg-proto-big-count">
              {isBuzzer ? '3' : '0'}
            </div>
          )}

          <h2 ref={heroWordRef} className="sg-proto-hero-word">
            {lang === 'ta' ? cfg.tamil : cfg.hero}
          </h2>
          <div ref={heroTamilRef} className="sg-proto-hero-tamil" lang="ta">
            {lang === 'ta' ? cfg.hero : cfg.tamil}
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
            {displayTeam} <span ref={scoreNumRef} className="num">{event.teamScoreAfter ?? 0}</span>
            {isCricket ? `/${event.wicketsAfter ?? 0}` : ''}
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
              <span className="block font-extrabold text-[15.5px] leading-tight text-white">{cfg.share}</span>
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
