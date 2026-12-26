import React, { useEffect, useRef, useState } from 'react';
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

function playOptionalTone(enabled: boolean) {
  if (!enabled) return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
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
 * True full-screen 360px mobile celebration overlay (Pillar E).
 * Auto-dismisses in 2.6s, tap anywhere to skip, never blocks next ball.
 * Lazy-loaded to keep initial bundle lean.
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

  useEffect(() => {
    if (!trigger) return;
    if (!prefs.enabled) {
      onDismiss();
      return;
    }
    if (prefs.hapticsEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(trigger.kind === 'WICKET' ? [60, 30, 60] : 40); } catch {}
    }
    playOptionalTone(prefs.soundEnabled);
    timerRef.current = window.setTimeout(() => {
      onDismiss();
    }, 2800);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [trigger?.id]);

  if (!trigger || !prefs.enabled) return null;

  const isWicket = trigger.kind === 'WICKET' || trigger.kind === 'HATTRICK_WICKET';
  const accent = isWicket ? '#ef4444' : trigger.kind === 'FOUR' ? '#38bdf8' : teamColor;
  const initials = (trigger.actorName || 'SG')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const togglePref = (key: keyof CelebrationPreferences) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveCelebrationPrefs(next);
  };

  return (
    <div
      role="dialog"
      aria-label={trigger.headline}
      onClick={() => {
        if (!showPrefs) onDismiss();
      }}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center p-5 text-center select-none cursor-pointer"
      style={{
        background: isReduced
          ? 'rgba(6, 11, 25, 0.94)'
          : `radial-gradient(circle at 50% 35%, ${accent}44 0%, #060b19 65%, #020617 100%)`,
      }}
    >
      {/* Top controls (Stop propagation so user can toggle EN/TA/sound/off cleanly) */}
      <div
        className="absolute top-4 inset-x-4 flex items-center justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
            className="min-h-[36px] px-2.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-white"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => togglePref('soundEnabled')}
            aria-label="Toggle sound"
            className="min-h-[36px] w-9 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center"
          >
            {prefs.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="min-h-[36px] px-2.5 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold text-white"
          >
            {showPrefs ? 'Done' : 'Settings'}
          </button>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Skip celebration"
          className="min-h-[36px] px-3 rounded-full bg-white/15 border border-white/25 text-xs font-black text-white inline-flex items-center gap-1"
        >
          Skip <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {showPrefs && (
        <div
          className="absolute top-16 left-4 z-10 w-64 rounded-2xl bg-slate-900 border border-slate-700 p-3 space-y-2 text-left text-xs text-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <label className="flex items-center justify-between cursor-pointer">
            <span>Celebrations</span>
            <input type="checkbox" checked={prefs.enabled} onChange={() => togglePref('enabled')} className="accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Sound (default off)</span>
            <input type="checkbox" checked={prefs.soundEnabled} onChange={() => togglePref('soundEnabled')} className="accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Haptic vibration</span>
            <input type="checkbox" checked={prefs.hapticsEnabled} onChange={() => togglePref('hapticsEnabled')} className="accent-emerald-500" />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Reduced motion</span>
            <input type="checkbox" checked={prefs.reducedMotion} onChange={() => togglePref('reducedMotion')} className="accent-emerald-500" />
          </label>
        </div>
      )}

      {/* Lightweight CSS confetti burst (capped at 14 nodes, zero continuous loop) */}
      {!isReduced && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="animate-confetti-drop absolute top-0 w-2.5 h-3 rounded-sm"
              style={{
                left: `${5 + i * 6.8}%`,
                backgroundColor: i % 3 === 0 ? accent : i % 3 === 1 ? '#a3e635' : '#fbbf24',
                animationDelay: `${(i % 5) * 0.08}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Center hero */}
      <div className="relative z-10 space-y-4 max-w-sm">
        <div
          className="w-20 h-20 rounded-full mx-auto flex items-center justify-center text-2xl font-black text-slate-950 shadow-2xl border-4 border-white/80"
          style={{ backgroundColor: accent }}
        >
          {initials}
        </div>

        <div className="inline-flex px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-black tracking-wider text-white">
          {trigger.badge}
        </div>

        <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight tracking-tight drop-shadow-lg">
          {lang === 'ta' ? getHeadlineTa(trigger.kind, trigger.headline) : trigger.headline}
        </h2>

        <p className="text-sm sm:text-base font-bold text-slate-200 leading-snug">
          {trigger.subline}
        </p>

        {contextLine && (
          <div className="px-4 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-black text-emerald-300 tabular-nums">
            {contextLine}
          </div>
        )}

        <div className="pt-2 flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {onShareMoment && (
            <button
              type="button"
              onClick={() => {
                const t = trigger;
                onDismiss();
                onShareMoment(t);
              }}
              className="min-h-[46px] px-6 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-2 shadow-lg"
            >
              <Share2 className="w-4 h-4" /> Share this moment
            </button>
          )}
          <span className="text-[11px] text-white/60">Tap anywhere to skip</span>
        </div>
      </div>
    </div>
  );
};

export default FullScreenCelebration;
