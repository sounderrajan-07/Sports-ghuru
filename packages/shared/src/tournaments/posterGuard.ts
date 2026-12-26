/**
 * Privacy guard for shareable posters & celebrations (Pillar B & E).
 * Blocks mobile numbers, email addresses, and raw private strings before rendering.
 */
export interface PrivacyScanResult {
  clean: boolean;
  reasons: string[];
}

const PHONE_RE = /(?:\+?\d[\d\s-]{8,14}\d)/g;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

export function scanPosterTextForPrivateData(texts: Array<string | null | undefined>): PrivacyScanResult {
  const reasons: string[] = [];
  for (const raw of texts) {
    const s = String(raw || '').trim();
    if (!s) continue;
    const phoneMatches = s.match(PHONE_RE) || [];
    for (const m of phoneMatches) {
      const digits = m.replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 13) {
        reasons.push('Mobile number detected — remove private phone numbers before generating poster.');
        break;
      }
    }
    if (EMAIL_RE.test(s)) {
      reasons.push('Email address detected — remove private emails before generating poster.');
    }
    EMAIL_RE.lastIndex = 0;
  }
  return { clean: reasons.length === 0, reasons: Array.from(new Set(reasons)) };
}

/** Celebration priority queue (Pillar E): hundred > hat-trick > five-for > fifty > wicket > six > four. */
export type CelebrationEventKind =
  | 'HUNDRED'
  | 'HATTRICK'
  | 'HATTRICK_WICKET'
  | 'HATTRICK_SIX'
  | 'FIVE_WICKET'
  | 'FIFTY'
  | 'MATCH_WIN'
  | 'SERIES_WIN'
  | 'MVP'
  | 'WICKET'
  | 'SIX'
  | 'FOUR'
  | 'MILESTONE'
  | 'GOAL'
  | 'SUPER_RAID'
  | 'ACE';

export const CELEBRATION_PRIORITY: Record<string, number> = {
  SERIES_WIN: 100,
  MATCH_WIN: 95,
  MVP: 92,
  HUNDRED: 90,
  HATTRICK: 85,
  HATTRICK_WICKET: 85,
  HATTRICK_SIX: 82,
  FIVE_WICKET: 80,
  FIFTY: 70,
  MILESTONE: 68,
  WICKET: 60,
  GOAL: 60,
  SUPER_RAID: 58,
  SIX: 50,
  ACE: 45,
  FOUR: 30,
};

export function pickHighestPriorityCelebration<T extends { kind: string }>(events: T[]): T | null {
  if (!Array.isArray(events) || events.length === 0) return null;
  let best = events[0];
  let bestScore = CELEBRATION_PRIORITY[String(best.kind).toUpperCase()] ?? 0;
  for (let i = 1; i < events.length; i++) {
    const score = CELEBRATION_PRIORITY[String(events[i].kind).toUpperCase()] ?? 0;
    if (score > bestScore) {
      best = events[i];
      bestScore = score;
    }
  }
  return best;
}

export interface CelebrationPreferences {
  enabled: boolean;
  soundEnabled: boolean; // Default OFF per pack spec
  hapticsEnabled: boolean; // Default ON per Phase 1 approved default
  reducedMotion: boolean;
}

export const DEFAULT_CELEBRATION_PREFS: CelebrationPreferences = {
  enabled: true,
  soundEnabled: false,
  hapticsEnabled: true,
  reducedMotion: false,
};

/** Privacy-safe aggregate share attribution source (no personal contacts/numbers). */
export type ShareSource = 'poster' | 'personal_card' | 'invite' | 'qr' | 'celebration' | 'whatsapp';

export function buildAttributedShareUrl(baseUrl: string, source: ShareSource): string {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set('src', source);
    return u.toString();
  } catch {
    return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}src=${source}`;
  }
}
