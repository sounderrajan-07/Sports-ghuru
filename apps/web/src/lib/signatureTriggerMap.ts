import { CORE_SIGNATURE_IDS, MEGA_SIGNATURES } from './proto3Data.js';

export type SignatureTriggerMode =
  | 'LIVE_EVENT'
  | 'STAT_THRESHOLD'
  | 'LEADERBOARD'
  | 'PROFILE'
  | 'ORGANISER'
  | 'PREVIEW_ONLY';

export type SignatureAudience = 'public' | 'scorer' | 'broadcast' | 'profile' | 'library';

export interface SignatureTriggerRow {
  id: string;
  label: string;
  category: string;
  triggerMode: SignatureTriggerMode;
  sourceEvent: string;
  maxPerMatch: number;
  cooldownSec: number;
  audience: SignatureAudience[];
  defaultEnabled: boolean;
  isCoreProtected: boolean;
  notes?: string;
}

export interface SignatureCapConfig {
  maxPerMatch: number;
  cooldownSec: number;
  defaultSignatureTakeoversPerMatch: number;
}

const DEFAULT_SIGNATURE_TAKEOVERS_PER_MATCH = 6;

const EXPLICIT_TRIGGERS: Record<string, Partial<SignatureTriggerRow>> = {
  'sig-intro': { triggerMode: 'ORGANISER', sourceEvent: 'MATCH_INTRO_START', maxPerMatch: 1, audience: ['public', 'broadcast'], isCoreProtected: true },
  'sig-fire': { triggerMode: 'PROFILE', sourceEvent: 'HOT_STREAK_3', maxPerMatch: 1, cooldownSec: 180, audience: ['public', 'profile'] },
  'sig-level': { triggerMode: 'PROFILE', sourceEvent: 'XP_LEVEL_UP', maxPerMatch: 2, audience: ['profile'] },
  'sig-crown': { triggerMode: 'LIVE_EVENT', sourceEvent: 'MVP_ANNOUNCED', maxPerMatch: 1, audience: ['public', 'broadcast', 'profile'], isCoreProtected: true },
  'sig-follow': { triggerMode: 'PROFILE', sourceEvent: 'FOLLOWER_MILESTONE', maxPerMatch: 3, cooldownSec: 60, audience: ['profile'] },
  'sig-trophy': { triggerMode: 'LIVE_EVENT', sourceEvent: 'MATCH_WIN', maxPerMatch: 1, audience: ['public', 'broadcast'], isCoreProtected: true },
  'sig-century': { triggerMode: 'LIVE_EVENT', sourceEvent: 'HUNDRED', maxPerMatch: 4, audience: ['public', 'scorer', 'broadcast'], isCoreProtected: true },
  'sig-hattrick': { triggerMode: 'LIVE_EVENT', sourceEvent: 'HAT_TRICK', maxPerMatch: 2, audience: ['public', 'scorer', 'broadcast'], isCoreProtected: true },
  'sig-golden': { triggerMode: 'LEADERBOARD', sourceEvent: 'TOP_SCORER_LEAD_CHANGE', maxPerMatch: 1, audience: ['public', 'broadcast'] },
  'sig-superover': { triggerMode: 'LIVE_EVENT', sourceEvent: 'SUPER_OVER_START', maxPerMatch: 1, audience: ['public', 'scorer', 'broadcast'], isCoreProtected: true },
  'sig-matchpoint': { triggerMode: 'LIVE_EVENT', sourceEvent: 'MATCH_POINT', maxPerMatch: 3, cooldownSec: 45, audience: ['public', 'broadcast'] },
  'sig-comeback': { triggerMode: 'LIVE_EVENT', sourceEvent: 'COMEBACK_WIN', maxPerMatch: 1, audience: ['public', 'broadcast'] },
  'sig-five': { triggerMode: 'LIVE_EVENT', sourceEvent: 'FIVE_WICKET', maxPerMatch: 2, audience: ['public', 'scorer', 'broadcast'], isCoreProtected: true },
  'sig-three': { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'WICKETS_REACH_3', maxPerMatch: 3, audience: ['public', 'broadcast'] },
};

function classifyByIdAndWord(id: string, word: string, cat: string): Partial<SignatureTriggerRow> {
  if (EXPLICIT_TRIGGERS[id]) return EXPLICIT_TRIGGERS[id];
  const low = `${id} ${word}`.toLowerCase();
  if (/super\s*10|super10/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'KABADDI_RAID_PTS_10', maxPerMatch: 2 };
  if (/high\s*5|high5/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'KABADDI_TACKLE_PTS_5', maxPerMatch: 2 };
  if (/all\s*out/.test(low)) return { triggerMode: 'LIVE_EVENT', sourceEvent: 'ALL_OUT', maxPerMatch: 4, isCoreProtected: true };
  if (/super\s*tackle/.test(low)) return { triggerMode: 'LIVE_EVENT', sourceEvent: 'SUPER_TACKLE', maxPerMatch: 3 };
  if (/do.or.die/.test(low)) return { triggerMode: 'LIVE_EVENT', sourceEvent: 'DO_OR_DIE_RAID', maxPerMatch: 3, cooldownSec: 60 };
  if (/orange\s*cap/.test(low)) return { triggerMode: 'LEADERBOARD', sourceEvent: 'ORANGE_CAP_LEAD_CHANGE', maxPerMatch: 1 };
  if (/purple\s*cap/.test(low)) return { triggerMode: 'LEADERBOARD', sourceEvent: 'PURPLE_CAP_LEAD_CHANGE', maxPerMatch: 1 };
  if (/maiden/.test(low)) return { triggerMode: 'LIVE_EVENT', sourceEvent: 'MAIDEN_OVER', maxPerMatch: 2 };
  if (/six\s*six/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'SIX_SIXES_IN_OVER', maxPerMatch: 1 };
  if (/partnership|100/.test(low) && cat === 'cricket') return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'PARTNERSHIP_100', maxPerMatch: 2 };
  if (/debut/.test(low)) return { triggerMode: 'PROFILE', sourceEvent: 'FIRST_RECORDED_MATCH', maxPerMatch: 1 };
  if (/clean\s*sheet/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'CLEAN_SHEET_FULL_TIME', maxPerMatch: 1 };
  if (/checkmate/.test(low)) return { triggerMode: 'LIVE_EVENT', sourceEvent: 'CHECKMATE', maxPerMatch: 1, isCoreProtected: true };
  if (/triple/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'BASKETBALL_TRIPLE_DOUBLE', maxPerMatch: 2 };
  if (/streak|10.?win/.test(low)) return { triggerMode: 'PROFILE', sourceEvent: 'WIN_STREAK_10', maxPerMatch: 1 };
  if (/record/.test(low)) return { triggerMode: 'STAT_THRESHOLD', sourceEvent: 'OFFICIAL_RECORD_BROKEN', maxPerMatch: 1 };
  if (/countdown|dream\s*team|fair\s*play/.test(low)) return { triggerMode: 'ORGANISER', sourceEvent: `ORGANISER_${id.toUpperCase()}`, maxPerMatch: 1 };
  if (/smash\s*king|brilliant|yorker|bicycle|alley|stick\s*wizard|ankle|spin\s*master/.test(low)) {
    return {
      triggerMode: 'PREVIEW_ONLY',
      sourceEvent: 'NONE_THIN_DATA',
      maxPerMatch: 0,
      defaultEnabled: false,
      notes: 'Thin-data: no automated radar/engine evaluation exists yet; library preview only.',
    };
  }
  return {
    triggerMode: 'PREVIEW_ONLY',
    sourceEvent: 'MANUAL_OR_FUTURE_HOOK',
    maxPerMatch: 2,
    defaultEnabled: true,
    notes: 'Available in library preview; promote to live trigger once scoring event hook is verified.',
  };
}

/** Complete 74-row typed trigger mapping table matching proto3Data 1:1. */
export const SIGNATURE_TRIGGER_MAP: SignatureTriggerRow[] = [
  ...CORE_SIGNATURE_IDS.map((c) => {
    const ov = classifyByIdAndWord(c.id, c.word, 'core');
    return {
      id: c.id,
      label: c.word,
      category: 'core',
      triggerMode: ov.triggerMode ?? 'PREVIEW_ONLY',
      sourceEvent: ov.sourceEvent ?? 'MANUAL_OR_FUTURE_HOOK',
      maxPerMatch: ov.maxPerMatch ?? 2,
      cooldownSec: ov.cooldownSec ?? 30,
      audience: ov.audience ?? ['public', 'library'],
      defaultEnabled: ov.defaultEnabled ?? true,
      isCoreProtected: Boolean(ov.isCoreProtected),
      notes: ov.notes,
    };
  }),
  ...MEGA_SIGNATURES.map((m) => {
    const ov = classifyByIdAndWord(m.id, m.word, m.cat);
    return {
      id: m.id,
      label: m.word,
      category: m.cat,
      triggerMode: ov.triggerMode ?? 'PREVIEW_ONLY',
      sourceEvent: ov.sourceEvent ?? 'MANUAL_OR_FUTURE_HOOK',
      maxPerMatch: ov.maxPerMatch ?? 2,
      cooldownSec: ov.cooldownSec ?? 45,
      audience: ov.audience ?? ['public', 'library'],
      defaultEnabled: ov.defaultEnabled ?? true,
      isCoreProtected: Boolean(ov.isCoreProtected),
      notes: ov.notes,
    };
  }),
];

export function validateSignatureCapConfig(input: Partial<SignatureCapConfig>): {
  valid: boolean;
  errors: string[];
  config: SignatureCapConfig;
} {
  const errors: string[] = [];
  const maxPerMatch = Number(input.maxPerMatch ?? 2);
  const cooldownSec = Number(input.cooldownSec ?? 30);
  const defaultSignatureTakeoversPerMatch = Number(
    input.defaultSignatureTakeoversPerMatch ?? DEFAULT_SIGNATURE_TAKEOVERS_PER_MATCH
  );

  if (!Number.isInteger(maxPerMatch) || maxPerMatch < 0 || maxPerMatch > 20) {
    errors.push('maxPerMatch must be an integer between 0 and 20.');
  }
  if (!Number.isInteger(cooldownSec) || cooldownSec < 0 || cooldownSec > 600) {
    errors.push('cooldownSec must be an integer between 0 and 600.');
  }
  if (
    !Number.isInteger(defaultSignatureTakeoversPerMatch) ||
    defaultSignatureTakeoversPerMatch < 0 ||
    defaultSignatureTakeoversPerMatch > 20
  ) {
    errors.push('defaultSignatureTakeoversPerMatch must be an integer between 0 and 20.');
  }
  return {
    valid: errors.length === 0,
    errors,
    config: { maxPerMatch, cooldownSec, defaultSignatureTakeoversPerMatch },
  };
}

/** Enforces Phase 6 rule: organisers cannot disable core moments (only platform admins can). */
export function canRoleToggleSignature(role: string, row: Pick<SignatureTriggerRow, 'isCoreProtected'>): boolean {
  const upper = String(role || '').toUpperCase();
  if (upper === 'SUPER_ADMIN' || upper === 'SPORTS_ADMIN') return true;
  if (upper === 'TOURNAMENT_ORGANISER') return !row.isCoreProtected;
  return false;
}

export function getSignatureTriggerSummary() {
  const byMode: Record<string, number> = {};
  for (const row of SIGNATURE_TRIGGER_MAP) {
    byMode[row.triggerMode] = (byMode[row.triggerMode] || 0) + 1;
  }
  return { total: SIGNATURE_TRIGGER_MAP.length, byMode };
}
