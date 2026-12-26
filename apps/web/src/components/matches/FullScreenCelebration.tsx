import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_CELEBRATION_PREFS,
  type CelebrationPreferences,
} from '@sports-ghuru/shared';
import { Share2, Volume2, VolumeX, X } from 'lucide-react';
import type { CelebrationTrigger } from './StadiumCelebrationOverlay.js';

const PREFS_KEY = 'sg_celebration_prefs_v1';

export function loadCelebrationPrefs(): CelebrationPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_CELEBRATION_PREFS;
    const parsed = JSON.parse(raw);
    return {
      enabled: parsed.enabled !== false,
      soundEnabled: Boolean(parsed.soundEnabled), // Default OFF
      hapticsEnabled: parsed.hapticsEnabled !== false, // Default ON
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_CELEBRATION_PREFS;
  }
}

export function saveCelebrationPrefs(prefs: CelebrationPreferences) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

function safeHexColor(raw?: string | null, fallback = '#10b981'): string {
  const s = String(raw || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
}

function getHeroGlyph(kind: string): string {
  const k = String(kind || '').toUpperCase();
  if (k === 'SIX' || k === 'HATTRICK_SIX') return '6';
  if (k === 'FOUR') return '4';
  if (k === 'WICKET' || k === 'HATTRICK_WICKET') return 'W';
  if (k === 'FIFTY') return '50';
  if (k === 'HUNDRED') return '100';
  if (k === 'FIVE_WICKET') return '5W';
  if (k === 'MILESTONE') return '★';
  if (k === 'GOAL') return '⚽';
  if (k === 'SUPER_RAID') return '⚡';
  return '🏆';
}

function getHeadlineTa(kind: string, fallback: string): string {
  const map: Record<string, string> = {
    SIX: 'சிக்ஸர்! (SIX!)',
    FOUR: 'பவுண்டரி! (FOUR!)',
    WICKET: 'விக்கெட்! (OUT!)',
    HATTRICK_SIX: 'ஹாட்ரிக் சிக்ஸர்!',
    HATTRICK_WICKET: 'ஹாட்ரிக் விக்கெட்!',
    MILESTONE: 'சாதனை மைல்கல்!',
    FIFTY: 'அரை சதம்! (FIFTY!)',
    HUNDRED: 'சதம்! (CENTURY!)',
    FIVE_WICKET: '5 விக்கெட் சாதனை!',
    GOAL: 'கோல்! (GOAL!)',
    SUPER_RAID: 'சூப்பர் ரெய்டு!',
    ACE: 'ஏஸ்! (ACE!)',
  };
  return map[String(kind).toUpperCase()] || fallback;
}

function playOptionalTone(enabled: boolean, isWicket: boolean) {
  if (!enabled) return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isWicket ? [392, 311, 261] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
      gain.gain.setValueAtTime(0.07, ctx.currentTime + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.08);
      osc.stop(ctx.currentTime + idx * 0.08 + 0.24);
    });
  } catch {}
}

interface FullScreenCelebrationProps {
  trigger: CelebrationTrigger | null;
  contextLine?: string;
  teamColor?: string;
  onDismiss: () => void;
  onShareMoment?: (trigger: CelebrationTrigger) => void;
}

/**
 * Broadcast-grade opaque full-screen mobile celebration overlay (Pillar E).
 * Rendered via React Portal on document.body so NO parent transform/overflow
 * can ever make it transparent, clipped, or overlap scorer controls.
 */
export const FullScreenCelebration: React.FC<FullScreenCelebrationProps> = ({
  trigger,
  contextLine,
  teamColor = '#10b981',
  onDismiss,
  onShareMoment,
}) => {
  const [prefs, setPrefs] = useState<CelebrationPreferences>(() => loadCelebrationPrefs());
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showPrefs, setShowPrefs] = useState(false);
  const timerRef = useRef<number | null>(null);

  const systemReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const isReduced = prefs.reducedMotion || systemReduced;

  const isWicket = trigger?.kind === 'WICKET' || trigger?.kind === 'HATTRICK_WICKET';
  const isFour = trigger?.kind === 'FOUR';
  const isMilestone =
    trigger?.kind === 'MILESTONE' ||
    trigger?.kind === 'HATTRICK_SIX' ||
    trigger?.kind === 'HATTRICK_WICKET';

  const palette = useMemo(() => {
    if (isWicket) {
      return {
        primary: '#ef4444',
        secondary: '#fb7185',
        glow: 'rgba(239, 68, 68, 0.55)',
        bgTop: '#3b0712',
        bgMid: '#19050b',
        badgeText: '#ffffff',
      };
    }
    if (isFour) {
      return {
        primary: '#0ea5e9',
        secondary: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.55)',
        bgTop: '#082f49',
        bgMid: '#041226',
        badgeText: '#020617',
      };
    }
    if (isMilestone) {
      return {
        primary: '#f59e0b',
        secondary: '#fde047',
        glow: 'rgba(251, 191, 36, 0.6)',
        bgTop: '#451a03',
        bgMid: '#170a02',
        badgeText: '#020617',
      };
    }
    const base = safeHexColor(teamColor, '#10b981');
    return {
      primary: base,
      secondary: '#a3e635',
      glow: 'rgba(16, 185, 129, 0.6)',
      bgTop: '#064e3b',
      bgMid: '#05191c',
      badgeText: '#020617',
    };
  }, [isWicket, isFour, isMilestone, teamColor]);

  // Precomputed radial firework particles
  const burstParticles = useMemo(() => {
    const colors = [palette.primary, palette.secondary, '#ffffff', '#fbbf24', '#a3e635'];
    return Array.from({ length: 24 }).map((_, i) => {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 110 + (i % 3) * 58;
      return {
        dx: `${Math.round(Math.cos(angle) * dist)}px`,
        dy: `${Math.round(Math.sin(angle) * dist)}px`,
        color: colors[i % colors.length],
        size: i % 2 === 0 ? 10 : 7,
        delay: `${(i % 4) * 0.04}s`,
        round: i % 3 === 0,
      };
    });
  }, [palette.primary, palette.secondary]);

  useEffect(() => {
    if (!trigger) return;
    if (!prefs.enabled) {
      onDismiss();
      return;
    }
    if (prefs.hapticsEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(isWicket ? [70, 40, 90] : [45, 25, 45]);
      } catch {}
    }
    playOptionalTone(prefs.soundEnabled, isWicket);
    timerRef.current = window.setTimeout(() => {
      onDismiss();
    }, 2800);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [trigger?.id]);

  if (!trigger || !prefs.enabled || typeof document === 'undefined') return null;

  const initials = (trigger.actorName || 'SG')
    .trim()
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const togglePref = (key: keyof CelebrationPreferences) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveCelebrationPrefs(next);
  };

  const heroGlyph = getHeroGlyph(trigger.kind);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={trigger.headline}
      onClick={() => {
        if (!showPrefs) onDismiss();
      }}
      className={`sg-cel-backdrop fixed inset-0 flex flex-col items-center justify-center px-5 py-16 text-center select-none cursor-pointer overflow-hidden ${
        !isReduced && isWicket ? 'sg-cel-shake' : ''
      }`}
      style={{
        zIndex: 9999,
        backgroundColor: '#050a18',
        backgroundImage: `radial-gradient(circle at 50% 42%, ${palette.bgTop} 0%, ${palette.bgMid} 52%, #020617 100%)`,
      }}
    >
      {/* Animated Stadium Spotlight Beams */}
      {!isReduced && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="sg-cel-beam absolute -top-24 left-1/4 w-44 h-[140vh] blur-2xl"
            style={{ background: `linear-gradient(180deg, ${palette.glow} 0%, transparent 75%)` }}
          />
          <div
            className="sg-cel-beam absolute -top-24 right-1/4 w-40 h-[140vh] blur-2xl"
            style={{
              background: `linear-gradient(180deg, ${palette.secondary}66 0%, transparent 75%)`,
              animationDelay: '1.1s',
            }}
          />
        </div>
      )}

      {/* Subtle Confetti Rain */}
      {!isReduced && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="animate-confetti-drop absolute -top-4 w-2.5 h-3.5 rounded-sm opacity-90"
              style={{
                left: `${4 + i * 5.3}%`,
                backgroundColor:
                  i % 4 === 0 ? palette.primary : i % 4 === 1 ? palette.secondary : i % 4 === 2 ? '#fbbf24' : '#ffffff',
                animationDelay: `${(i % 6) * 0.14}s`,
                animationDuration: `${1.5 + (i % 3) * 0.35}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Top controls with safe padding */}
      <div
        className="absolute top-0 inset-x-0 px-4 pt-5 pb-3 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent z-20"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
            className="min-h-[36px] px-3 rounded-full bg-slate-900/90 border border-white/25 text-xs font-bold text-white shadow"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => togglePref('soundEnabled')}
            aria-label="Toggle sound"
            className="min-h-[36px] w-9 rounded-full bg-slate-900/90 border border-white/25 text-white flex items-center justify-center shadow"
          >
            {prefs.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="min-h-[36px] px-3 rounded-full bg-slate-900/90 border border-white/25 text-[11px] font-bold text-white shadow"
          >
            {showPrefs ? 'Done' : 'Settings'}
          </button>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Skip celebration"
          className="min-h-[36px] px-3.5 rounded-full bg-white text-slate-950 text-xs font-black inline-flex items-center gap-1 shadow-lg"
        >
          Skip <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {showPrefs && (
        <div
          className="absolute top-16 left-4 z-30 w-64 rounded-2xl bg-slate-900 border border-slate-600 p-3.5 space-y-2.5 text-left text-xs text-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <label className="flex items-center justify-between cursor-pointer">
            <span>Full-screen celebrations</span>
            <input type="checkbox" checked={prefs.enabled} onChange={() => togglePref('enabled')} className="w-4 h-4 accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Sound effect (default off)</span>
            <input type="checkbox" checked={prefs.soundEnabled} onChange={() => togglePref('soundEnabled')} className="w-4 h-4 accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Haptic vibration</span>
            <input type="checkbox" checked={prefs.hapticsEnabled} onChange={() => togglePref('hapticsEnabled')} className="w-4 h-4 accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Reduced motion</span>
            <input type="checkbox" checked={prefs.reducedMotion} onChange={() => togglePref('reducedMotion')} className="w-4 h-4 accent-emerald-500" />
          </label>
        </div>
      )}

      {/* Center Broadcast Hero Emblem + Firework Burst */}
      <div className="relative z-10 flex flex-col items-center gap-4 max-w-xs sm:max-w-sm w-full">
        <div className="relative flex items-center justify-center w-36 h-36">
          {/* Expanding Shockwave Rings */}
          {!isReduced && (
            <>
              <span
                className="sg-cel-ring absolute inset-2 rounded-full border-4"
                style={{ borderColor: palette.primary }}
              />
              <span
                className="sg-cel-ring absolute inset-2 rounded-full border-2"
                style={{ borderColor: palette.secondary, animationDelay: '0.45s' }}
              />
              {/* Radial Firework Burst */}
              {burstParticles.map((p, idx) => (
                <span
                  key={`${trigger.id}-p-${idx}`}
                  className="sg-cel-particle absolute pointer-events-none"
                  style={
                    {
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      borderRadius: p.round ? '9999px' : '2px',
                      animationDelay: p.delay,
                      '--sg-dx': p.dx,
                      '--sg-dy': p.dy,
                    } as React.CSSProperties
                  }
                />
              ))}
            </>
          )}

          {/* Solid High-Contrast Glowing Emblem Circle */}
          <div
            className="sg-cel-hero relative z-10 w-28 h-28 rounded-full flex flex-col items-center justify-center border-4 border-white shadow-2xl"
            style={{
              backgroundColor: palette.primary,
              boxShadow: `0 0 55px ${palette.glow}, 0 0 18px ${palette.secondary}`,
              color: palette.badgeText,
            }}
          >
            <span className="text-5xl font-black leading-none tracking-tighter">{heroGlyph}</span>
            {initials && (
              <span className="text-[11px] font-black uppercase tracking-widest opacity-85 mt-0.5">
                {initials}
              </span>
            )}
          </div>
        </div>

        {/* Badge Pill */}
        <div
          className="inline-flex px-4 py-1 rounded-full text-[11px] font-black uppercase tracking-[0.14em] shadow-lg"
          style={{ backgroundColor: palette.secondary, color: '#020617' }}
        >
          {trigger.badge}
        </div>

        {/* Huge Kinetic Headline */}
        <h2
          className="sg-cel-headline text-4xl sm:text-5xl font-black text-white leading-[1.05] tracking-tight"
          style={{ textShadow: `0 6px 28px ${palette.glow}, 0 2px 6px rgba(0,0,0,0.9)` }}
        >
          {lang === 'ta' ? getHeadlineTa(trigger.kind, trigger.headline) : trigger.headline}
        </h2>

        {/* Subline */}
        <p className="text-sm sm:text-base font-bold text-slate-100 leading-snug max-w-[300px]">
          {trigger.subline}
        </p>

        {/* Live Match Context Pill */}
        {contextLine && (
          <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-white/20 text-xs font-black text-emerald-300 tabular-nums shadow-xl">
            {contextLine}
          </div>
        )}

        {/* Action */}
        <div className="pt-2 flex flex-col items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
          {onShareMoment && (
            <button
              type="button"
              onClick={() => {
                const t = trigger;
                onDismiss();
                onShareMoment(t);
              }}
              className="min-h-[46px] px-6 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-2 shadow-xl"
            >
              <Share2 className="w-4 h-4" /> Share this moment
            </button>
          )}
          <span className="text-[11px] font-semibold text-white/65">Tap anywhere to continue</span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default FullScreenCelebration;
