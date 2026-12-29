import { prisma } from '../../utils/prisma.js';

export const DEFAULT_PLATFORM_SETTINGS: Record<string, Record<string, any>> = {
  general: {
    siteName: 'SPORTS GHURU',
    tagline: 'Live Scoring • Athletes • Academies',
    logoUrl: '',
    contactEmail: 'support@sportsghuru.in',
    contactPhone: '+91 98401 12233',
    socialInstagram: 'https://instagram.com/sportsghuru',
    socialYoutube: 'https://youtube.com/@sportsghuru',
    socialWhatsapp: 'https://wa.me/919840112233',
  },
  seo: {
    defaultTitle: 'Sports Ghuru | Live Multi-Sport Scores, Athletes & Academies',
    defaultDescription: 'Chennai-first multi-sport scoring, verified athlete passports, academies, and tournaments.',
    ogImageUrl: '',
  },
  languages: {
    defaultLang: 'en',
    tamilEnabled: true,
  },
  registration: {
    allowPublicRegister: true,
    requirePhoneVerification: false,
    allowedRoles: ['PARENT', 'ATHLETE', 'ACADEMY_OWNER', 'COACH', 'TOURNAMENT_ORGANISER'],
  },
  scoring: {
    cricketDefaultOvers: 20,
    footballHalfMin: 45,
    basketballQuarterMin: 10,
    kabaddiHalfMin: 20,
    volleyballSetPoints: 25,
  },
  featureFlags: {
    tournaments: true,
    courses: true,
    comments: true,
    registrations: true,
    liveScoring: true,
  },
  animations: {
    globalEnabled: true,
    defaultIntensity: 'Full' as 'Full' | 'Subtle' | 'Off',
    sports: {
      cricket: true,
      kabaddi: true,
      football: true,
      badminton: true,
      volleyball: true,
      basketball: true,
      tennis: true,
      tabletennis: true,
      hockey: true,
      athletics: true,
      swimming: true,
      chess: true,
    },
  },
  maintenance: {
    enabled: false,
    message: 'Sports Ghuru is undergoing scheduled maintenance. Please check back shortly.',
  },
  rbacMatrix: {
    SUPER_ADMIN: ['overview', 'news', 'media', 'banners', 'scores', 'tournaments', 'events', 'verification', 'users', 'academies', 'coaches', 'officials', 'programs', 'athletes', 'trials', 'settings', 'roles', 'audit-logs'],
    SPORTS_ADMIN: ['overview', 'news', 'media', 'banners', 'scores', 'tournaments', 'events', 'verification', 'users', 'academies', 'coaches', 'officials', 'programs', 'athletes', 'trials', 'settings', 'audit-logs'],
    EDITOR: ['news', 'media'],
    MODERATOR: ['overview', 'verification'],
    VIEWER: ['users', 'academies', 'coaches', 'officials', 'programs', 'athletes', 'tournaments', 'events'],
  },
};

export const DEFAULT_NOTIFICATION_TEMPLATES = [
  {
    key: 'WELCOME_ATHLETE',
    channel: 'EMAIL',
    subject: 'Welcome to Sports Ghuru!',
    body: 'Hi {{name}}, your Sports Ghuru Athlete Passport is ready.',
    isActive: true,
  },
  {
    key: 'TRIAL_CONFIRMED_WA',
    channel: 'WHATSAPP',
    subject: null,
    body: 'Hi {{name}}, your free trial at {{academy}} is confirmed for {{date}}.',
    isActive: true,
  },
  {
    key: 'TOURNAMENT_ALERT',
    channel: 'IN_APP',
    subject: 'Tournament Update',
    body: 'Registrations are open for {{tournament}} in {{city}}.',
    isActive: true,
  },
];

export async function ensureSettingsDefaults() {
  const existing = await prisma.platformSetting.findMany({ select: { key: true } });
  const existingKeys = new Set(existing.map((e) => e.key));
  const missing = Object.entries(DEFAULT_PLATFORM_SETTINGS).filter(([k]) => !existingKeys.has(k));
  if (missing.length > 0) {
    await prisma.platformSetting.createMany({
      data: missing.map(([key, val]) => ({
        key,
        group: key,
        valueJson: JSON.stringify(val),
      })),
      skipDuplicates: true,
    });
  }

  const tplCount = await prisma.notificationTemplate.count();
  if (tplCount === 0) {
    await prisma.notificationTemplate.createMany({
      data: DEFAULT_NOTIFICATION_TEMPLATES,
      skipDuplicates: true,
    });
  }
}

export async function getSettingGroup<T = Record<string, any>>(group: string): Promise<T> {
  await ensureSettingsDefaults();
  const row = await prisma.platformSetting.findUnique({ where: { key: group } });
  const base = DEFAULT_PLATFORM_SETTINGS[group] || {};
  if (!row?.valueJson) return base as T;
  try {
    return { ...base, ...JSON.parse(row.valueJson) } as T;
  } catch {
    return base as T;
  }
}

export async function getAllSettingsMap(): Promise<Record<string, any>> {
  await ensureSettingsDefaults();
  const rows = await prisma.platformSetting.findMany();
  const result: Record<string, any> = { ...DEFAULT_PLATFORM_SETTINGS };
  for (const r of rows) {
    try {
      result[r.key] = { ...(DEFAULT_PLATFORM_SETTINGS[r.key] || {}), ...JSON.parse(r.valueJson || '{}') };
    } catch {}
  }
  return result;
}

export async function getPublicSettingsPayload() {
  const all = await getAllSettingsMap();
  return {
    general: all.general,
    seo: all.seo,
    languages: all.languages,
    featureFlags: all.featureFlags,
    animations: all.animations,
    maintenance: all.maintenance,
    scoring: all.scoring,
  };
}
