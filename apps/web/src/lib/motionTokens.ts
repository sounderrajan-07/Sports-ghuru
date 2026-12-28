/**
 * Single-source Motion Tokens — Sports Ghuru Premium Animation Pack.
 * Zero magic durations/easings inside celebration or toss components.
 */
export const MOTION_EASING = {
  outExpo: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOutQuart: 'cubic-bezier(0.76, 0, 0.24, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

export const MOTION_DURATION_MS = {
  micro: 140,
  standard: 280,
  slam: 420,
  settle: 600,
  celebrationPublic: 2400,
  celebrationScorer: 1800,
  tossFlip: 1600,
  skipExit: 220, // < 300ms acceptance budget
  stagger: 50,
} as const;

export const MOTION_PHYSICS = {
  overshootScale: 1.06,
  shakeMaxPx: 6,
  shakeCycles: 2,
  shakeDurationMs: 180,
  dprCap: 2,
  cameraPushScale: 1.04,
} as const;

export type DeviceMotionTier = 'high' | 'mid' | 'low';

export const PARTICLE_BUDGET_BY_TIER: Record<DeviceMotionTier, number> = {
  high: 120,
  mid: 70,
  low: 0,
};

export type CelebrationIntensity = 'Full' | 'Subtle' | 'Off';
export type CelebrationVariant = 'public' | 'scorer' | 'broadcast';

export type CelebrationState =
  | 'IDLE'
  | 'ANTICIPATION'
  | 'IMPACT'
  | 'SETTLE'
  | 'SHARE_PROMPT'
  | 'EXIT';

export const CELEBRATION_EVENT_PRIORITY = {
  SERIES_WIN: 100,
  MATCH_WIN: 98,
  MVP_ANNOUNCED: 95,
  NEW_RECORD: 94,
  SWIM_RECORD: 94,
  BUZZER_BEATER: 92,
  CHECKMATE: 92,
  HUNDRED: 90,
  GOLD: 90,
  SWIM_GOLD: 90,
  HAT_TRICK: 88,
  HOCKEY_HAT_TRICK: 88,
  PHOTO_FINISH: 86,
  FINAL_TOUCH: 86,
  ALL_OUT: 85,
  COMEBACK: 85,
  MATCH_POINT: 82,
  TENNIS_MATCH_POINT: 82,
  TT_MATCH_POINT: 82,
  FIVE_WICKET: 80,
  BRILLIANT_MOVE: 80,
  FIFTY: 75,
  GOAL: 75,
  HOCKEY_GOAL: 75,
  SLAM_DUNK: 75,
  DEUCE: 72,
  SUPER_RAID: 70,
  BREAK_POINT: 70,
  SUPER_TACKLE: 65,
  SUPER_SPIKE: 65,
  THREE_POINTER: 65,
  CHECK: 65,
  SIX: 60,
  WICKET: 60,
  SAVED: 60,
  HOCKEY_SAVED: 60,
  SMASH: 60,
  ACE: 60,
  BLOCK: 60,
  TENNIS_ACE: 60,
  TT_SMASH: 60,
  FOUR: 40,
  MAIDEN: 20,
} as const;

export const SIX_STORYBOARD_TIMELINE_MS = {
  public: {
    total: 2400,
    anticipationEnd: 180,
    flightEnd: 650,
    slamEnd: 1070,
    heroStart: 900,
    heroEnd: 1400,
    particlesEnd: 1700,
    settleEnd: 2100,
    shareStart: 2100,
  },
  scorer: {
    total: 1800,
    anticipationEnd: 140,
    flightEnd: 480,
    slamEnd: 820,
    heroStart: 680,
    heroEnd: 1120,
    particlesEnd: 1350,
    settleEnd: 1580,
    shareStart: 1580,
  },
} as const;

export const TEAM_COLOR_PRESETS = {
  yellow: {
    key: 'yellow',
    label: 'Yellow (CSK)',
    primary: '#facc15',
    secondary: '#fde047',
    glow: 'rgba(250, 204, 21, 0.45)',
    gradientFrom: '#fef08a',
    gradientTo: '#eab308',
    onPrimary: '#060b19',
  },
  red: {
    key: 'red',
    label: 'Red (RCB)',
    primary: '#ef4444',
    secondary: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.45)',
    gradientFrom: '#fecaca',
    gradientTo: '#ef4444',
    onPrimary: '#ffffff',
  },
  blue: {
    key: 'blue',
    label: 'Blue (MI)',
    primary: '#3b82f6',
    secondary: '#93c5fd',
    glow: 'rgba(59, 130, 246, 0.45)',
    gradientFrom: '#bfdbfe',
    gradientTo: '#3b82f6',
    onPrimary: '#ffffff',
  },
  purple: {
    key: 'purple',
    label: 'Purple (KKR)',
    primary: '#a855f7',
    secondary: '#e9d5ff',
    glow: 'rgba(168, 85, 247, 0.45)',
    gradientFrom: '#e9d5ff',
    gradientTo: '#a855f7',
    onPrimary: '#ffffff',
  },
} as const;

export type TeamColorPresetKey = keyof typeof TEAM_COLOR_PRESETS;

export function isDataSaverActive(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  const eff = String(conn.effectiveType || '').toLowerCase();
  return eff === 'slow-2g' || eff === '2g';
}

const AUTO_TIER_KEY = 'sg_motion_auto_tier_v1';

export function recordSlowFrameDowngrade() {
  try {
    sessionStorage.setItem(AUTO_TIER_KEY, 'low');
  } catch {}
}

export function detectDeviceMotionTier(): DeviceMotionTier {
  if (typeof window !== 'undefined') {
    try {
      if (sessionStorage.getItem(AUTO_TIER_KEY) === 'low') return 'low';
    } catch {}
  }
  if (isDataSaverActive()) return 'low';
  if (typeof navigator === 'undefined') return 'mid';
  const cores = Number((navigator as any).hardwareConcurrency || 4);
  const mem = Number((navigator as any).deviceMemory || 4);
  if (cores <= 2 || mem <= 2) return 'low';
  if (cores >= 8 && mem >= 6) return 'high';
  return 'mid';
}

export function resolveHeroNameSizeClass(name: string): string {
  const len = String(name || '').trim().length;
  if (len <= 14) return 'text-2xl sm:text-3xl';
  if (len <= 24) return 'text-xl sm:text-2xl';
  return 'text-base sm:text-xl leading-snug';
}
