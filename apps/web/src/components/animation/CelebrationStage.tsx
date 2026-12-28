import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Share2, Volume2, VolumeX, X } from 'lucide-react';
import {
  detectDeviceMotionTier,
  isDataSaverActive,
  MOTION_DURATION_MS,
  MOTION_EASING,
  MOTION_PHYSICS,
  PARTICLE_BUDGET_BY_TIER,
  recordSlowFrameDowngrade,
  resolveHeroNameSizeClass,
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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rot: number;
  vrot: number;
}

function safeColor(raw?: string | null, fallback = '#10b981'): string {
  const s = String(raw || '').trim();
  // Never use live red (#ef4444/#dc2626) inside WICKET — red is reserved for LIVE badge.
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
}

function hexToGlow(hex: string, alpha = 0.44): string {
  const clean = safeColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getInitials(name: string): string {
  const parts = String(name || 'SG').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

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

/**
 * Unified production Celebration Stage (Phase 2: SIX / FOUR / WICKET).
 * Separate portal layer above controls & bottom nav; restores focus on exit;
 * tap-anywhere skip <300ms; never writes score data.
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
  const [elapsedMs, setElapsedMs] = useState(0);
  const [teamRunsDisplay, setTeamRunsDisplay] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const impactRef = useRef(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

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
  const isWicket = evType === 'WICKET';
  const isFour = evType === 'FOUR';
  const isMaiden = evType === 'MAIDEN';
  const isFifty = evType === 'FIFTY';
  const isHundred = evType === 'HUNDRED';
  const isFiveFor = evType === 'FIVE_WICKET';
  const isHatTrick = evType === 'HAT_TRICK';
  const isWin = evType === 'MATCH_WIN' || evType === 'SERIES_WIN';
  const isMvp = evType === 'MVP_ANNOUNCED';
  const isGoldMoment = isFifty || isHundred || isHatTrick || isWin || isMvp;

  // Exact pack durations (Phase 2 + Phase 3)
  const totalMs = isMaiden
    ? 1400
    : isHundred
      ? 3200
      : isHatTrick
        ? 3000
        : isFiveFor
          ? 2800
          : isFifty
            ? 2600
            : evType === 'SERIES_WIN'
              ? 3600
              : evType === 'MATCH_WIN'
                ? 3400
                : isMvp
                  ? 2800
                  : variant === 'scorer'
                    ? isFour ? 1400 : 1800
                    : isFour ? 1900 : 2400;
  const anticipationEnd = variant === 'scorer' ? 140 : isWicket ? 200 : 180;
  const impactAt = isMaiden ? 100 : variant === 'scorer' ? 440 : isWicket ? 550 : isFour ? 440 : 600;
  const heroStart = impactAt + (isWicket ? 160 : 200);
  const settleStart = Math.round(totalMs * 0.72);
  const shareStart = Math.round(totalMs * 0.84);

  // Team colour drives celebration; gold for milestones/win/MVP; NO live red on WICKET!
  const rawTeam = safeColor(event?.teamColor, isGoldMoment ? '#f59e0b' : isFour ? '#38bdf8' : isWicket ? '#eab308' : '#10b981');
  const primary = isWicket && /^#(ef4444|dc2626|e11d48)$/i.test(rawTeam) ? '#eab308' : rawTeam;
  const glow = hexToGlow(primary, 0.45);
  const particleBudget = reducedMotion || isMaiden
    ? 0
    : isFour
      ? Math.round(PARTICLE_BUDGET_BY_TIER[tier] * 0.5)
      : isWicket
        ? Math.round(PARTICLE_BUDGET_BY_TIER[tier] * 0.35)
        : PARTICLE_BUDGET_BY_TIER[tier];

  const finishAndRestoreFocus = () => {
    onComplete();
    try {
      prevFocusRef.current?.focus();
    } catch {}
  };

  const handleSkip = () => {
    if (isExiting || !event) return;
    setIsExiting(true);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    window.setTimeout(finishAndRestoreFocus, MOTION_DURATION_MS.skipExit);
  };

  useEffect(() => {
    if (!event) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    if (effectiveIntensity === 'Off') {
      finishAndRestoreFocus();
      return;
    }

    setLang(event.language || 'en');
    setShowSettings(false);
    setIsExiting(false);
    setElapsedMs(0);
    setTeamRunsDisplay(Number(event.teamScoreBefore ?? event.teamScoreAfter ?? 0));
    impactRef.current = false;
    startRef.current = performance.now();

    let particles: Particle[] = [];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') || null;
    const syncCanvasSize = () => {
      if (!canvas || !ctx || particleBudget <= 0) return;
      const dpr = Math.min(MOTION_PHYSICS.dprCap, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    let lastFrameAt = performance.now();
    let slowFrames = 0;

    const spawnBurst = () => {
      if (!particleBudget) return;
      const cx = window.innerWidth * (isFour ? 0.5 : 0.55);
      const cy = window.innerHeight * (isWicket ? 0.44 : 0.36);
      const colors = [primary, '#a3e635', '#ffffff', '#fde047'];
      particles = Array.from({ length: particleBudget }).map((_, i) => {
        const a = (Math.PI * 2 * i) / particleBudget + (Math.random() - 0.5) * 0.3;
        const sp = (isFour ? 2.1 : 2.8) + Math.random() * 5.8;
        return {
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (isWicket ? 1.0 : 2.0),
          size: 3 + Math.random() * 5,
          color: colors[i % colors.length],
          alpha: 1,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.2,
        };
      });
    };

    const runsBefore = Number(event.teamScoreBefore ?? event.teamScoreAfter ?? 0);
    const runsAfter = Number(event.teamScoreAfter ?? runsBefore);

    const tick = (now: number) => {
      if (document.hidden) {
        lastFrameAt = now;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const dt = now - lastFrameAt;
      lastFrameAt = now;
      if (dt > 24 && dt < 200) {
        slowFrames += 1;
        if (slowFrames >= 8) {
          recordSlowFrameDowngrade();
          particles = []; // drop particles smoothly without error
        }
      }
      const el = now - startRef.current;
      setElapsedMs(Math.min(totalMs, Math.round(el)));

      if (!impactRef.current && el >= impactAt) {
        impactRef.current = true;
        spawnBurst();
        playOptionalTone(settings.soundEnabled, isWicket);
        if (settings.hapticsEnabled && !reducedMotion && tier !== 'low' && navigator.vibrate) {
          try { navigator.vibrate(isWicket ? [40, 25, 40] : 30); } catch {}
        }
      }

      if (el >= settleStart) {
        const p = Math.min(1, (el - settleStart) / Math.max(1, totalMs - settleStart));
        const eased = 1 - Math.pow(1 - p, 3);
        setTeamRunsDisplay(Math.round(runsBefore + (runsAfter - runsBefore) * eased));
      }

      if (ctx && canvas) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        for (const pt of particles) {
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.14;
          pt.vx *= 0.99;
          pt.alpha = Math.max(0, pt.alpha - 0.017);
          pt.rot += pt.vrot;
          if (pt.alpha <= 0.01) continue;
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.65);
          ctx.restore();
        }
      }

      if (el >= totalMs) {
        setIsExiting(true);
        window.setTimeout(finishAndRestoreFocus, MOTION_DURATION_MS.skipExit);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', syncCanvasSize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [event?.eventId]);

  if (!event || typeof document === 'undefined' || effectiveIntensity === 'Off') return null;

  const heroWord = (() => {
    const map: Record<string, [string, string]> = {
      SIX: ['SIX!', 'ஆறு!'],
      FOUR: ['FOUR!', 'நான்கு!'],
      WICKET: ['OUT!', 'அவுட்!'],
      FIFTY: ['FIFTY!', 'அரை சதம்!'],
      HUNDRED: ['HUNDRED!', 'சதம்!'],
      FIVE_WICKET: ['FIVE-FOR!', '5 விக்கெட்!'],
      HAT_TRICK: ['HAT-TRICK!', 'ஹாட்ரிக்!'],
      MAIDEN: ['MAIDEN!', 'மெய்டன்!'],
      MATCH_WIN: ['VICTORY!', 'வெற்றி!'],
      SERIES_WIN: ['SERIES WON!', 'தொடர் வெற்றி!'],
      MVP_ANNOUNCED: ['MVP!', 'ஆட்டநாயகன்!'],
    };
    const pair = map[evType] || ['YES!', 'சிறப்பு!'];
    return lang === 'ta' ? pair[1] : pair[0];
  })();

  const updateSetting = <K extends keyof CelebrationSettings>(key: K, value: CelebrationSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveCelebrationSettings(next);
  };

  // MAIDEN: non-takeover subtle top banner (1,400ms, never blocks scorer taps)
  if (isMaiden || effectiveIntensity === 'Subtle') {
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        onClick={handleSkip}
        className="fixed top-4 inset-x-3 mx-auto max-w-md z-[9999] rounded-2xl bg-[#060b19] border px-4 py-3 shadow-2xl flex items-center justify-between gap-3 cursor-pointer"
        style={{
          borderColor: primary,
          opacity: isExiting ? 0 : 1,
          transition: `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`,
        }}
      >
        <div className="min-w-0">
          <div className="text-lg font-black leading-none" style={{ color: primary }}>
            {heroWord}
          </div>
          <div className="text-xs font-bold text-white mt-1 break-words">
            {event.playerName}
            {isWicket && event.dismissalText ? ` · ${lang === 'ta' ? event.dismissalTextTa || event.dismissalText : event.dismissalText}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-sm font-black text-emerald-300">
            {event.teamScoreAfter ?? 0}/{event.wicketsAfter ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Tap to dismiss</div>
        </div>
      </div>,
      document.body
    );
  }

  const showImpact = reducedMotion ? elapsedMs >= 60 : elapsedMs >= impactAt;
  const showHero = reducedMotion ? elapsedMs >= 80 : elapsedMs >= heroStart;
  const showShare = variant === 'public' && (reducedMotion ? elapsedMs >= 200 : elapsedMs >= shareStart);
  const doShake = !reducedMotion && tier !== 'low' && evType === 'SIX' && elapsedMs >= impactAt && elapsedMs <= impactAt + MOTION_PHYSICS.shakeDurationMs;
  const showWhiteFlash = !reducedMotion && isWicket && elapsedMs >= impactAt && elapsedMs <= impactAt + 90;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-label={`${heroWord} ${event.playerName}`}
      onClick={() => {
        if (!showSettings) handleSkip();
      }}
      className={`fixed inset-0 overflow-hidden select-none cursor-pointer flex flex-col items-center justify-center px-5 ${
        doShake ? 'sg-six-shake' : ''
      }`}
      style={{
        zIndex: 9999,
        backgroundColor: variant === 'broadcast' ? 'transparent' : '#060b19',
        backgroundImage:
          variant === 'broadcast'
            ? 'none'
            : `radial-gradient(circle at 50% 36%, ${glow} 0%, #060b19 64%, #020617 100%)`,
        opacity: isExiting ? 0 : 1,
        transition: `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`,
      }}
    >
      {/* WICKET 80ms white flash (no red!) */}
      {showWhiteFlash && (
        <div aria-hidden="true" className="sg-white-flash pointer-events-none fixed inset-0 bg-white z-30" />
      )}

      {/* FOUR boundary rope light sweep */}
      {!reducedMotion && isFour && elapsedMs >= anticipationEnd && (
        <div
          aria-hidden="true"
          className="sg-four-sweep pointer-events-none fixed bottom-24 inset-x-0 h-3 blur-sm"
          style={{ backgroundColor: primary }}
        />
      )}

      {/* SIX ball arc */}
      {!reducedMotion && evType === 'SIX' && elapsedMs >= anticipationEnd && elapsedMs <= impactAt + 60 && (
        <svg aria-hidden="true" className="pointer-events-none fixed inset-0 w-full h-full" viewBox="0 0 360 640">
          <g className="sg-six-ball" style={{ transformOrigin: '180px 320px' }}>
            <circle cx="180" cy="320" r="14" fill="#ffffff" />
            <circle cx="180" cy="320" r="10" fill={primary} />
          </g>
        </svg>
      )}

      {/* FOUR ball racing along ground */}
      {!reducedMotion && isFour && elapsedMs >= anticipationEnd && elapsedMs <= impactAt + 60 && (
        <svg aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-20 w-full h-14" viewBox="0 0 360 56">
          <g className="sg-four-ball">
            <circle cx="180" cy="28" r="10" fill="#ffffff" />
            <circle cx="180" cy="28" r="7" fill={primary} />
          </g>
        </svg>
      )}

      {/* Canvas particle burst */}
      {particleBudget > 0 && (
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 w-full h-full" />
      )}

      {/* Top controls (hidden in broadcast variant) */}
      {variant !== 'broadcast' && (
        <div
          className="absolute top-0 inset-x-0 px-4 pt-5 pb-3 flex items-center justify-between gap-2 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
              className="min-h-[36px] px-3 rounded-full bg-slate-900/90 border border-white/20 text-xs font-bold text-white"
            >
              {lang === 'en' ? 'தமிழ்' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => updateSetting('soundEnabled', !settings.soundEnabled)}
              aria-label="Toggle sound"
              className="min-h-[36px] w-9 rounded-full bg-slate-900/90 border border-white/20 text-white flex items-center justify-center"
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="min-h-[36px] px-2.5 rounded-full bg-slate-900/90 border border-white/20 text-[11px] font-bold text-white"
            >
              {showSettings ? 'Done' : 'Settings'}
            </button>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[36px] px-3.5 rounded-full bg-white text-slate-950 text-xs font-black inline-flex items-center gap-1 shadow-lg"
          >
            Skip <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showSettings && (
        <div
          className="absolute top-16 left-4 z-40 w-64 rounded-2xl bg-slate-900 border border-slate-700 p-3 space-y-2.5 text-left text-xs text-white shadow-2xl"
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
                    settings.intensity === m ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Sound (default off)</span>
            <input type="checkbox" checked={settings.soundEnabled} onChange={() => updateSetting('soundEnabled', !settings.soundEnabled)} className="accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Haptic vibration</span>
            <input type="checkbox" checked={settings.hapticsEnabled} onChange={() => updateSetting('hapticsEnabled', !settings.hapticsEnabled)} className="accent-emerald-500" />
          </label>
        </div>
      )}

      {/* Center Stage Content */}
      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-sm gap-3.5">
        {/* WICKET: Shattering SVG stumps & flying bails */}
        {isWicket && showImpact && (
          <svg viewBox="0 0 120 76" className="w-28 h-18 mx-auto" aria-hidden="true">
            <rect className={reducedMotion ? '' : 'sg-stump-l'} x="36" y="18" width="6" height="54" rx="2" fill={primary} />
            <rect className={reducedMotion ? '' : 'sg-stump-m'} x="57" y="18" width="6" height="54" rx="2" fill="#fde047" />
            <rect className={reducedMotion ? '' : 'sg-stump-r'} x="78" y="18" width="6" height="54" rx="2" fill={primary} />
            <rect className={reducedMotion ? '' : 'sg-bail-fly'} x="35" y="11" width="24" height="5" rx="2" fill="#ffffff" />
            <rect className={reducedMotion ? '' : 'sg-bail-fly'} x="61" y="11" width="24" height="5" rx="2" fill="#ffffff" />
          </svg>
        )}

        {/* Five-for: 5 stumps lighting up one by one (90ms stagger) */}
        {isFiveFor && showImpact && (
          <div className="flex items-center justify-center gap-2.5 py-1">
            {[0, 1, 2, 3, 4].map((i) => {
              const lit = elapsedMs >= impactAt + i * 90;
              return (
                <span
                  key={i}
                  className="w-3 h-10 rounded-full transition-all duration-150"
                  style={{
                    backgroundColor: lit ? '#fde047' : 'rgba(255,255,255,0.18)',
                    boxShadow: lit ? '0 0 14px rgba(253,224,71,0.8)' : 'none',
                    transform: lit ? 'scale(1.1)' : 'scale(0.9)',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Huge Hero Word */}
        {showImpact && (
          <div className={reducedMotion ? 'space-y-1' : 'sg-six-slam space-y-1'}>
            <div className="flex items-baseline justify-center gap-2">
              <h2
                className="font-black leading-none tracking-tight"
                style={{
                  fontSize: isFour || isWin ? 'clamp(48px, 16vw, 80px)' : 'clamp(58px, 19vw, 96px)',
                  color: primary,
                  textShadow: `0 6px 28px ${glow}`,
                }}
              >
                {heroWord}
              </h2>
              {(evType === 'SIX' || evType === 'FOUR') && (
                <span className="text-3xl font-black text-[#a3e635] tabular-nums">
                  {evType === 'SIX' ? '+6' : '+4'}
                </span>
              )}
            </div>
            <div className="mx-auto h-1.5 w-32 rounded-full bg-[#a3e635] sg-lime-sweep" />
            {(isFifty || isHundred) && (
              <div className="text-5xl font-black text-[#fde047] tabular-nums pt-1">
                {Math.min(
                  event.milestoneCountTarget || (isHundred ? 100 : 50),
                  Math.round(
                    Math.min(1, (elapsedMs - impactAt) / 700) *
                      (event.milestoneCountTarget || (isHundred ? 100 : 50))
                  )
                )}
              </div>
            )}
          </div>
        )}

        {/* Secondary same-ball achievement note (e.g., "Reached with a SIX!") */}
        {event.secondaryNote && showImpact && (
          <div className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold text-[#a3e635]">
            {event.secondaryNote}
          </div>
        )}

        {/* Hat-trick victims list */}
        {isHatTrick && event.hatTrickVictims && event.hatTrickVictims.length > 0 && showHero && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-slate-200">
            {event.hatTrickVictims.map((v, i) => (
              <span key={i} className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-amber-400/40">
                W{i + 1}: {v}
              </span>
            ))}
          </div>
        )}

        {/* Match/Series Win summary */}
        {isWin && showImpact && (
          <div className="space-y-1.5">
            {event.seriesScoreDisplay && (
              <div className="text-4xl font-black text-[#fde047] tabular-nums">{event.seriesScoreDisplay}</div>
            )}
            {event.isWhitewash && (
              <div className="inline-flex px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase">
                Clean Sweep Whitewash
              </div>
            )}
            {event.resultSummary && (
              <div className="text-sm font-bold text-white">{event.resultSummary}</div>
            )}
          </div>
        )}

        {/* MVP Breakdown Top 3 (staggered 50ms, exact mvp_formula_v1 totals) */}
        {isMvp && showHero && (
          <div className="w-full space-y-1.5 text-xs">
            {event.mvpTotalPoints != null && (
              <div className="text-4xl font-black text-[#a3e635] tabular-nums">
                {event.mvpTotalPoints} <span className="text-sm font-bold text-white">pts</span>
              </div>
            )}
            {(event.mvpTopLines || []).slice(0, 3).map((l, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-900/90 border border-white/15"
              >
                <span className="text-slate-200 font-semibold">{l.label}</span>
                <span className="font-black text-emerald-300 tabular-nums">{l.points >= 0 ? `+${l.points}` : l.points}</span>
              </div>
            ))}
          </div>
        )}

        {/* Player Hero (FULL NAME NEVER TRUNCATED) */}
        {showHero && (
          <div className={`${reducedMotion ? '' : 'sg-hero-rise'} flex flex-col items-center gap-2 w-full`}>
            {event.photoUrl ? (
              <img
                src={event.photoUrl}
                alt={event.playerName}
                className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-2xl"
              />
            ) : (
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-black border-4 border-white shadow-2xl"
                style={{ backgroundColor: primary, color: '#060b19' }}
              >
                {getInitials(event.playerName)}
              </div>
            )}

            <div className={`font-black text-white px-2 break-words ${resolveHeroNameSizeClass(event.playerName)}`}>
              {event.playerName}
            </div>

            {isWicket && (event.dismissalText || event.dismissalTextTa) && (
              <div className="text-sm font-bold text-slate-200 px-3">
                {lang === 'ta' ? event.dismissalTextTa || event.dismissalText : event.dismissalText}
              </div>
            )}

            {isWicket && event.bowlerName && (
              <div className="px-3.5 py-1.5 rounded-xl bg-[#0f172a] border border-white/15 text-xs font-bold text-amber-300 tabular-nums">
                {event.bowlerName} {event.bowlerFigures ? `· ${event.bowlerFigures}` : ''}
              </div>
            )}

            {!isWicket && event.playerScore && (
              <div className="text-sm font-bold text-slate-200 tabular-nums">
                {event.teamShort ? `${event.teamShort} · ` : ''}
                {event.playerScore}
              </div>
            )}
          </div>
        )}

        {/* Team Score Snapshot */}
        {showImpact && (
          <div className="px-4 py-2 rounded-2xl bg-[#0f172a] border border-emerald-500/35 text-xs font-black text-white tabular-nums flex items-center gap-2.5">
            <span className="text-emerald-300">
              {event.teamShort || event.teamName} {teamRunsDisplay}/{event.wicketsAfter ?? 0}
            </span>
            {event.oversDisplay && <span className="text-slate-400">({event.oversDisplay} ov)</span>}
            {event.runRateAfter && <span className="text-slate-300">RR {event.runRateAfter}</span>}
          </div>
        )}

        {showShare && onShareMoment && (
          <div className="pt-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                const ev = event;
                handleSkip();
                onShareMoment(ev);
              }}
              className="min-h-[46px] px-6 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#060b19] text-xs font-black inline-flex items-center gap-2 shadow-xl"
            >
              <Share2 className="w-4 h-4" />
              {lang === 'ta' ? 'பகிரவும்' : 'Share moment'}
            </button>
          </div>
        )}
      </div>

      {variant !== 'broadcast' && (
        <div className="absolute bottom-6 text-[11px] font-semibold text-white/60">
          {variant === 'scorer' ? 'Tap anywhere to score next ball' : 'Tap anywhere to skip'}
        </div>
      )}
    </div>,
    document.body
  );
};

export default CelebrationStage;
