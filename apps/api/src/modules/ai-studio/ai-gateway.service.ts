import crypto from 'node:crypto';
import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

export type AiLanguage = 'en' | 'ta' | 'tanglish';
export type AiPersona =
  | 'MATCH_ASSISTANT'
  | 'TOURNAMENT_REPORTER'
  | 'TOURNAMENT_GENIUS'
  | 'ADMIN_INTELLIGENCE'
  | 'ATHLETE_INTELLIGENCE'
  | 'COACH_GENIUS'
  | 'TALENT_DISCOVERY'
  | 'CAREER_ADVISOR'
  | 'MATCH_PREDICTOR';

export type AiProviderMode = 'EXTERNAL_LLM' | 'DETERMINISTIC_TEMPLATE_FALLBACK';

export interface AiEnvelope<T> {
  persona: AiPersona;
  lang: AiLanguage;
  providerMode: AiProviderMode;
  aiAssisted: boolean;
  label: string;
  cached: boolean;
  sources: Array<{ type: string; id: string; label?: string }>;
  generatedAt: string;
  data: T;
}

const ROLE_DAILY_LIMITS: Record<string, number> = {
  SUPER_ADMIN: 1000,
  SPORTS_ADMIN: 600,
  MODERATOR: 400,
  EDITOR: 400,
  ORGANISER: 200,
  TOURNAMENT_ORGANISER: 200,
  SCORER: 300,
  OFFICIAL: 200,
  COACH: 200,
  ACADEMY_OWNER: 200,
  USER: 80,
};

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const responseCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function detectConfiguredProvider(): {
  providerMode: AiProviderMode;
  providerName: string;
  label: string;
} {
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { providerMode: 'EXTERNAL_LLM', providerName: 'openai', label: 'AI-assisted (OpenAI)' };
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { providerMode: 'EXTERNAL_LLM', providerName: 'gemini', label: 'AI-assisted (Gemini)' };
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    return { providerMode: 'EXTERNAL_LLM', providerName: 'anthropic', label: 'AI-assisted (Anthropic)' };
  }
  return {
    providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
    providerName: 'deterministic-rules',
    label: 'Deterministic template (no AI provider configured)',
  };
}

export function normalizeAiLang(raw?: unknown): AiLanguage {
  const s = String(raw || 'en').toLowerCase().trim();
  if (s === 'ta' || s === 'tamil') return 'ta';
  if (s === 'tanglish' || s === 'ta-en') return 'tanglish';
  return 'en';
}

export async function checkRoleUsageLimit(userId: string, role: string): Promise<{ used: number; limit: number }> {
  const limit = ROLE_DAILY_LIMITS[String(role || 'USER').toUpperCase()] ?? ROLE_DAILY_LIMITS.USER;
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const used = await prisma.auditLog.count({
    where: {
      userId,
      action: 'AI_ASSIST_INVOKED',
      createdAt: { gte: startOfDay },
    },
  });

  if (used >= limit) {
    throw Object.assign(
      new Error(`Daily AI assistant limit reached (${used}/${limit}). Please try again tomorrow.`),
      { statusCode: 429, code: 'AI_DAILY_LIMIT_EXCEEDED' }
    );
  }
  return { used, limit };
}

function makeCacheKey(persona: AiPersona, lang: AiLanguage, cacheKeySeed: string): string {
  return crypto
    .createHash('sha256')
    .update(`${persona}:${lang}:${cacheKeySeed}`)
    .digest('hex');
}

export async function runAiTask<T>(opts: {
  userId?: string | null;
  userRole?: string;
  persona: AiPersona;
  lang?: AiLanguage;
  cacheKeySeed?: string;
  resourceType?: string;
  resourceId?: string | null;
  sources: Array<{ type: string; id: string; label?: string }>;
  deterministicFn: () => Promise<T> | T;
  llmFn?: (providerName: string) => Promise<T>;
  skipAudit?: boolean;
}): Promise<AiEnvelope<T>> {
  const lang = normalizeAiLang(opts.lang);
  const provider = detectConfiguredProvider();

  if (opts.userId) {
    await checkRoleUsageLimit(opts.userId, opts.userRole || 'USER');
  }

  const cKey = opts.cacheKeySeed ? makeCacheKey(opts.persona, lang, opts.cacheKeySeed) : null;
  if (cKey) {
    const hit = responseCache.get(cKey);
    if (hit && hit.expiresAt > Date.now()) {
      return {
        persona: opts.persona,
        lang,
        providerMode: provider.providerMode,
        aiAssisted: provider.providerMode === 'EXTERNAL_LLM',
        label: provider.label,
        cached: true,
        sources: opts.sources,
        generatedAt: new Date().toISOString(),
        data: hit.value as T,
      };
    }
  }

  let result: T;
  let actualMode: AiProviderMode = 'DETERMINISTIC_TEMPLATE_FALLBACK';
  let actualLabel = 'Deterministic template (no AI provider configured)';

  if (provider.providerMode === 'EXTERNAL_LLM' && opts.llmFn) {
    try {
      result = await opts.llmFn(provider.providerName);
      actualMode = 'EXTERNAL_LLM';
      actualLabel = provider.label;
    } catch {
      // Safe deterministic fallback if external provider errors or times out
      result = await opts.deterministicFn();
      actualMode = 'DETERMINISTIC_TEMPLATE_FALLBACK';
      actualLabel = 'Deterministic fallback (AI provider unavailable)';
    }
  } else {
    result = await opts.deterministicFn();
  }

  if (cKey) {
    // Keep memory bounded
    if (responseCache.size > 500) {
      const oldest = responseCache.keys().next().value;
      if (oldest) responseCache.delete(oldest);
    }
    responseCache.set(cKey, { expiresAt: Date.now() + CACHE_TTL_MS, value: result });
  }

  if (!opts.skipAudit) {
    await recordAuditLog({
      userId: opts.userId || null,
      action: 'AI_ASSIST_INVOKED',
      resourceType: opts.resourceType || opts.persona,
      resourceId: opts.resourceId || null,
      details: {
        persona: opts.persona,
        lang,
        providerMode: actualMode,
        sourcesCount: opts.sources.length,
        cached: false,
      },
    }).catch(() => undefined);
  }

  return {
    persona: opts.persona,
    lang,
    providerMode: actualMode,
    aiAssisted: actualMode === 'EXTERNAL_LLM',
    label: actualLabel,
    cached: false,
    sources: opts.sources,
    generatedAt: new Date().toISOString(),
    data: result,
  };
}

export async function getAiUsageSummary(days = 7) {
  const since = new Date(Date.now() - Math.max(1, Math.min(90, days)) * 86_400_000);
  const logs = await prisma.auditLog.findMany({
    where: { action: 'AI_ASSIST_INVOKED', createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: { id: true, userId: true, resourceType: true, detailsJson: true, createdAt: true },
  });

  const byPersona: Record<string, number> = {};
  const byProviderMode: Record<string, number> = {};
  const byLang: Record<string, number> = {};

  for (const l of logs) {
    let d: any = {};
    try {
      d = l.detailsJson ? JSON.parse(l.detailsJson) : {};
    } catch {
      d = {};
    }
    const persona = String(d.persona || l.resourceType || 'UNKNOWN');
    const mode = String(d.providerMode || 'DETERMINISTIC_TEMPLATE_FALLBACK');
    const lang = String(d.lang || 'en');
    byPersona[persona] = (byPersona[persona] || 0) + 1;
    byProviderMode[mode] = (byProviderMode[mode] || 0) + 1;
    byLang[lang] = (byLang[lang] || 0) + 1;
  }

  const provider = detectConfiguredProvider();
  return {
    windowDays: days,
    totalInvocations: logs.length,
    configuredProvider: provider,
    roleDailyLimits: ROLE_DAILY_LIMITS,
    byPersona,
    byProviderMode,
    byLang,
  };
}
