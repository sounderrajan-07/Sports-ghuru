import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Share2, X } from 'lucide-react';
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  MOTION_PHYSICS,
  PARTICLE_BUDGET_BY_TIER,
  resolveHeroNameSizeClass,
  SIX_STORYBOARD_TIMELINE_MS,
  TEAM_COLOR_PRESETS,
  type CelebrationIntensity,
  type CelebrationState,
  type CelebrationVariant,
  type DeviceMotionTier,
  type TeamColorPresetKey,
} from '../../lib/motionTokens.js';

export interface SixMomentSample {
  playerName: string;
  teamName: string;
  teamShort: string;
  teamColorKey: TeamColorPresetKey;
  photoUrl?: string | null;
  playerScore: string; // e.g. "34* (11)"
  teamScoreBefore: number; // e.g. 47
  teamScoreAfter: number; // e.g. 53
  wickets: number; // e.g. 1
  oversDisplay: string; // e.g. "3.0"
  runRateAfter: string; // e.g. "17.7"
}

interface SixPrototypeStageProps {
  active: boolean;
  moment: SixMomentSample;
  lang: 'en' | 'ta';
  intensity: CelebrationIntensity;
  variant: CelebrationVariant;
  reducedMotion: boolean;
  tier: DeviceMotionTier;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
  showDevReadout?: boolean;
  onExit: (skipLatencyMs?: number) => void;
  onShareMoment?: () => void;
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

function getInitials(name: string): string {
  const parts = String(name || 'SG').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const SixPrototypeStage: React.FC<SixPrototypeStageProps> = ({
  active,
  moment,
  lang,
  intensity,
  variant,
  reducedMotion,
  tier,
  hapticsEnabled = true,
  showDevReadout = true,
  onExit,
  onShareMoment,
}) => {
  const [phase, setPhase] = useState<CelebrationState>('IDLE');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [teamRunsDisplay, setTeamRunsDisplay] = useState(moment.teamScoreBefore);
  const [plusSixDisplay, setPlusSixDisplay] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const impactFiredRef = useRef(false);
  const skipBtnRef = useRef<HTMLButtonElement | null>(null);
  const palette = TEAM_COLOR_PRESETS[moment.teamColorKey] || TEAM_COLOR_PRESETS.yellow;
  const tl = variant === 'scorer' ? SIX_STORYBOARD_TIMELINE_MS.scorer : SIX_STORYBOARD_TIMELINE_MS.public;
  const particleCount = reducedMotion ? 0 : PARTICLE_BUDGET_BY_TIER[tier];

  const handleSkip = () => {
    if (isExiting || !active) return;
    const tapAt = performance.now();
    setIsExiting(true);
    setPhase('EXIT');
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    window.setTimeout(() => {
      const doneAt = performance.now();
      onExit(Math.round(doneAt - tapAt));
    }, MOTION_DURATION_MS.skipExit);
  };

  // Focus trap start on takeover
  useEffect(() => {
    if (active) {
      skipBtnRef.current?.focus();
    }
  }, [active]);

  // Master storyboard RAF loop + canvas particles (transform/opacity + DPR cap 2)
  useEffect(() => {
    if (!active) {
      setPhase('IDLE');
      setElapsedMs(0);
      setIsExiting(false);
      impactFiredRef.current = false;
      return;
    }

    if (intensity === 'Off') {
      setTeamRunsDisplay(moment.teamScoreAfter);
      const id = window.setTimeout(() => onExit(0), 120);
      return () => window.clearTimeout(id);
    }

    setIsExiting(false);
    setTeamRunsDisplay(moment.teamScoreBefore);
    setPlusSixDisplay(0);
    impactFiredRef.current = false;
    startRef.current = performance.now();
    setPhase('ANTICIPATION');

    let particles: Particle[] = [];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') || null;

    if (canvas && ctx && particleCount > 0) {
      const dpr = Math.min(MOTION_PHYSICS.dprCap, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const spawnBurst = () => {
      if (!particleCount) return;
      const cx = window.innerWidth * 0.62;
      const cy = window.innerHeight * 0.34;
      const colors = [palette.primary, palette.secondary, '#a3e635', '#ffffff'];
      particles = Array.from({ length: particleCount }).map((_, i) => {
        const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.25;
        const speed = 2.6 + Math.random() * 6.8;
        return {
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          size: 3 + Math.random() * 5,
          color: colors[i % colors.length],
          alpha: 1,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.24,
        };
      });
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const el = now - startRef.current;
      setElapsedMs(Math.min(tl.total, Math.round(el)));

      if (el < tl.anticipationEnd) {
        setPhase('ANTICIPATION');
      } else if (el < tl.particlesEnd) {
        if (!impactFiredRef.current && el >= tl.flightEnd) {
          impactFiredRef.current = true;
          setPhase('IMPACT');
          spawnBurst();
          if (hapticsEnabled && !reducedMotion && tier !== 'low' && navigator.vibrate) {
            try { navigator.vibrate(30); } catch {}
          }
        }
        // +6 count up during slam window
        if (el >= tl.flightEnd) {
          const p = Math.min(1, (el - tl.flightEnd) / 360);
          setPlusSixDisplay(Math.max(1, Math.round(p * 6)));
        }
      } else if (el < tl.shareStart) {
        setPhase('SETTLE');
        setPlusSixDisplay(6);
        const p = Math.min(1, (el - tl.particlesEnd) / (tl.settleEnd - tl.particlesEnd));
        const eased = 1 - Math.pow(1 - p, 3);
        setTeamRunsDisplay(Math.round(moment.teamScoreBefore + (moment.teamScoreAfter - moment.teamScoreBefore) * eased));
      } else if (el < tl.total) {
        setPhase('SHARE_PROMPT');
        setTeamRunsDisplay(moment.teamScoreAfter);
      } else {
        setPhase('EXIT');
        setIsExiting(true);
        window.setTimeout(() => onExit(undefined), MOTION_DURATION_MS.skipExit);
        return;
      }

      // Draw & update canvas particles
      if (ctx && canvas) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if (particles.length > 0) {
          for (const pt of particles) {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.14;
            pt.vx *= 0.99;
            pt.alpha = Math.max(0, pt.alpha - 0.015);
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
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [active, intensity, variant, reducedMotion, tier, moment.playerName, moment.teamColorKey]);

  if (!active || typeof document === 'undefined' || intensity === 'Off') return null;

  const heroWord = lang === 'ta' ? 'ஆறு!' : 'SIX!';
  const nameCls = resolveHeroNameSizeClass(moment.playerName);
  const showBallFlight = !reducedMotion && elapsedMs >= tl.anticipationEnd && elapsedMs <= tl.flightEnd + 60;
  const showImpact = reducedMotion ? elapsedMs >= 100 : elapsedMs >= tl.flightEnd;
  const showHero = reducedMotion ? elapsedMs >= 100 : elapsedMs >= tl.heroStart;
  const showShare = variant === 'public' && (reducedMotion ? elapsedMs >= 300 : elapsedMs >= tl.shareStart);
  const doShake = !reducedMotion && tier !== 'low' && elapsedMs >= tl.flightEnd && elapsedMs <= tl.flightEnd + MOTION_PHYSICS.shakeDurationMs;

  // Subtle variant: non-takeover top banner
  if (intensity === 'Subtle') {
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        onClick={handleSkip}
        className="fixed top-4 inset-x-3 mx-auto max-w-md z-[9999] rounded-2xl bg-[#060b19] border border-emerald-500/50 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 cursor-pointer"
        style={{
          opacity: isExiting ? 0 : 1,
          transition: `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`,
        }}
      >
        <div className="min-w-0">
          <div className="text-lg font-black leading-none" style={{ color: palette.primary }}>
            {heroWord} +6
          </div>
          <div className="text-xs font-bold text-white mt-1 break-words">{moment.playerName}</div>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-sm font-black text-emerald-300">
            {teamRunsDisplay}/{moment.wickets}
          </div>
          <div className="text-[11px] text-slate-400">Tap to skip</div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-label={`${heroWord} by ${moment.playerName}`}
      onClick={handleSkip}
      className={`fixed inset-0 overflow-hidden select-none cursor-pointer flex flex-col items-center justify-center px-5 ${
        doShake ? 'sg-six-shake' : ''
      }`}
      style={{
        zIndex: 9999,
        backgroundColor: variant === 'broadcast' ? 'transparent' : '#060b19',
        backgroundImage:
          variant === 'broadcast'
            ? 'none'
            : `radial-gradient(circle at 50% 34%, ${palette.glow} 0%, #060b19 62%, #020617 100%)`,
        opacity: isExiting ? 0 : 1,
        transform: isExiting
          ? 'scale(0.96)'
          : !reducedMotion && elapsedMs >= tl.anticipationEnd && elapsedMs < tl.flightEnd
            ? `scale(${MOTION_PHYSICS.cameraPushScale})`
            : 'scale(1)',
        transition: isExiting
          ? `opacity ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}, transform ${MOTION_DURATION_MS.skipExit}ms ${MOTION_EASING.inOutQuart}`
          : `transform ${tl.flightEnd - tl.anticipationEnd}ms ${MOTION_EASING.outExpo}`,
      }}
    >
      {/* Beat 1: Rising team-colour light streak */}
      {!reducedMotion && elapsedMs < tl.flightEnd && (
        <div
          aria-hidden="true"
          className="sg-six-streak pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 w-24 h-full blur-2xl"
          style={{ background: `linear-gradient(0deg, ${palette.primary} 0%, transparent 75%)` }}
        />
      )}

      {/* Beat 2: Canvas particle layer (tier-capped, DPR <= 2) */}
      {particleCount > 0 && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 w-full h-full"
        />
      )}

      {/* Single glow pulse behind hero (no loop) */}
      {!reducedMotion && showImpact && (
        <div
          aria-hidden="true"
          className="sg-single-glow pointer-events-none absolute w-72 h-72 rounded-full blur-3xl"
          style={{ backgroundColor: palette.primary }}
        />
      )}

      {/* Beat 2: Glowing cricket ball arc */}
      {showBallFlight && (
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 w-full h-full flex items-center justify-center"
          viewBox="0 0 360 640"
        >
          <g className="sg-six-ball" style={{ transformOrigin: '180px 320px' }}>
            <ellipse cx="164" cy="336" rx="34" ry="8" fill={palette.secondary} opacity="0.35" transform="rotate(-38 164 336)" />
            <circle cx="180" cy="320" r="14" fill="#ffffff" />
            <circle cx="180" cy="320" r="10" fill={palette.primary} />
          </g>
        </svg>
      )}

      {/* Top Skip / Dev Readout Bar (Hidden in broadcast variant) */}
      {variant !== 'broadcast' && (
        <div
          className="absolute top-0 inset-x-0 px-4 pt-5 pb-3 flex items-center justify-between gap-2 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          {showDevReadout ? (
            <span className="px-2.5 py-1 rounded-full bg-black/70 border border-white/15 text-[11px] font-mono text-emerald-300 tabular-nums">
              {phase} · {elapsedMs}ms · {tier} ({particleCount}p)
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
              Sports Ghuru
            </span>
          )}
          <button
            ref={skipBtnRef}
            type="button"
            onClick={handleSkip}
            className="min-h-[38px] px-3.5 rounded-full bg-white text-slate-950 text-xs font-black inline-flex items-center gap-1 shadow-lg"
          >
            Skip <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Centered Choreography */}
      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-sm gap-4">
        {/* Beat 3: SIX! / ஆறு! Typography Slam + +6 Count-Up */}
        {showImpact && (
          <div className={reducedMotion ? 'space-y-1' : 'sg-six-slam space-y-1'}>
            <div className="flex items-baseline justify-center gap-2.5">
              <h2
                className="font-black leading-none tracking-tight"
                style={{
                  fontSize: 'clamp(64px, 21vw, 108px)',
                  backgroundImage: `linear-gradient(180deg, ${palette.gradientFrom} 0%, ${palette.gradientTo} 100%)`,
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                {heroWord}
              </h2>
              <span className="text-3xl sm:text-4xl font-black text-[#a3e635] tabular-nums">
                +{plusSixDisplay || 6}
              </span>
            </div>
            {/* Lime highlight underline sweep */}
            <div className="mx-auto h-1.5 w-36 rounded-full bg-[#a3e635] sg-lime-sweep" />
          </div>
        )}

        {/* Beat 4: Player Hero — FULL NAME NEVER TRUNCATED */}
        {showHero && (
          <div className={`${reducedMotion ? '' : 'sg-hero-rise'} flex flex-col items-center gap-2.5 w-full`}>
            {moment.photoUrl ? (
              <img
                src={moment.photoUrl}
                alt={moment.playerName}
                className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-2xl"
              />
            ) : (
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-black border-4 border-white shadow-2xl"
                style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
              >
                {getInitials(moment.playerName)}
              </div>
            )}

            <div className={`font-black text-white px-2 break-words ${nameCls}`}>
              {moment.playerName}
            </div>

            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-slate-200 tabular-nums">
              <span
                className="px-2 py-0.5 rounded-md font-black text-[11px]"
                style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
              >
                {moment.teamShort}
              </span>
              <span>{moment.playerScore}</span>
            </div>
          </div>
        )}

        {/* Beat 5: Team Score Count-Up */}
        {showImpact && (
          <div className="px-4 py-2 rounded-2xl bg-[#0f172a] border border-emerald-500/35 text-xs sm:text-sm font-black text-white tabular-nums flex items-center gap-2.5">
            <span className="text-emerald-300">
              {moment.teamShort} {teamRunsDisplay}/{moment.wickets}
            </span>
            <span className="text-slate-400">({moment.oversDisplay} ov)</span>
            <span className="text-slate-300">RR {moment.runRateAfter}</span>
          </div>
        )}

        {/* Beat 6: Share Prompt (Public variant only) */}
        {showShare && (
          <div className="pt-2 flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={onShareMoment || handleSkip}
              className="min-h-[46px] px-6 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#060b19] text-xs font-black inline-flex items-center gap-2 shadow-xl"
            >
              <Share2 className="w-4 h-4" />
              {lang === 'ta' ? 'பகிரவும் (Share)' : 'Share moment'}
            </button>
          </div>
        )}
      </div>

      {/* Bottom tap hint */}
      {variant !== 'broadcast' && (
        <div className="absolute bottom-6 text-[11px] font-semibold text-white/60">
          {variant === 'scorer' ? 'Tap anywhere to score next ball' : 'Tap anywhere to skip'}
        </div>
      )}
    </div>,
    document.body
  );
};

export default SixPrototypeStage;
