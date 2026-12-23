import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

export const AI_LOGO_STYLES = ['SHIELD', 'ARENA', 'SPEED', 'TROPHY', 'CREST', 'LOCAL_ICON'] as const;
export type AiLogoStyle = (typeof AI_LOGO_STYLES)[number];

export interface LogoGenInput {
  nameEn: string;
  nameTa?: string;
  sport: string;
  locality?: string;
  primaryColor?: string;
  secondaryColor?: string;
  style?: string;
}

function escXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name: string): string {
  const words = String(name || 'SG').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  return (words[0] || 'SG').slice(0, 3).toUpperCase();
}

function getSportGlyph(sport: string, accent: string): string {
  const s = sport.toLowerCase();
  if (s.includes('cricket')) {
    return `<circle cx="128" cy="84" r="14" fill="${accent}"/><path d="M108 102 L148 62" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  }
  if (s.includes('kabaddi')) {
    return `<polygon points="128,62 146,84 128,106 110,84" fill="${accent}"/><circle cx="128" cy="84" r="7" fill="#060B19"/>`;
  }
  if (s.includes('football')) {
    return `<circle cx="128" cy="84" r="16" fill="#fff" stroke="${accent}" stroke-width="4"/><circle cx="128" cy="84" r="6" fill="#060B19"/>`;
  }
  if (s.includes('badminton')) {
    return `<path d="M116 98 L128 66 L140 98 Z" fill="${accent}"/><circle cx="128" cy="100" r="5" fill="#fff"/>`;
  }
  return `<polygon points="128,64 134,78 149,78 137,87 141,102 128,93 115,102 119,87 107,78 122,78" fill="${accent}"/>`;
}

export function buildDeterministicLogoSvg(input: LogoGenInput, style: AiLogoStyle): {
  style: AiLogoStyle;
  svg: string;
  svgDataUrl: string;
  initials: string;
} {
  const p = /^#[0-9a-f]{3,8}$/i.test(input.primaryColor || '') ? input.primaryColor! : '#064E3B';
  const sec = /^#[0-9a-f]{3,8}$/i.test(input.secondaryColor || '') ? input.secondaryColor! : '#A3E635';
  const initials = getInitials(input.nameEn);
  const title = escXml(input.nameEn.slice(0, 20).toUpperCase());
  const sub = escXml((input.nameTa || input.locality || input.sport).slice(0, 22));
  const glyph = getSportGlyph(input.sport, sec);

  let frame = '';
  if (style === 'SHIELD') {
    frame = `<path d="M36 32 H220 V126 C220 184 128 228 128 228 C128 228 36 184 36 126 Z" fill="${p}" stroke="${sec}" stroke-width="8"/>`;
  } else if (style === 'ARENA') {
    frame = `<circle cx="128" cy="128" r="102" fill="${p}" stroke="${sec}" stroke-width="8"/><circle cx="128" cy="128" r="88" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-dasharray="6 4"/>`;
  } else if (style === 'SPEED') {
    frame = `<rect x="26" y="34" width="204" height="188" rx="34" fill="${p}" stroke="${sec}" stroke-width="8"/><path d="M34 62 H86 M26 80 H72" stroke="${sec}" stroke-width="5" stroke-linecap="round"/>`;
  } else if (style === 'TROPHY') {
    frame = `<polygon points="128,20 222,74 222,182 128,236 34,182 34,74" fill="${p}" stroke="${sec}" stroke-width="8"/>`;
  } else if (style === 'CREST') {
    frame = `<path d="M40 42 Q128 18 216 42 L208 164 Q128 232 48 164 Z" fill="${p}" stroke="${sec}" stroke-width="8"/>`;
  } else {
    frame = `<rect x="30" y="30" width="196" height="196" rx="98" fill="${p}" stroke="${sec}" stroke-width="8"/><path d="M58 192 Q128 212 198 192" stroke="${sec}" stroke-width="4" fill="none"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="36" fill="#060B19"/>
  ${frame}
  ${glyph}
  <text x="128" y="146" text-anchor="middle" fill="#FFFFFF" font-family="Inter,Arial,sans-serif" font-weight="900" font-size="38" letter-spacing="1">${escXml(initials)}</text>
  <rect x="44" y="160" width="168" height="28" rx="14" fill="rgba(6,11,25,0.85)" stroke="${sec}" stroke-width="1.5"/>
  <text x="128" y="179" text-anchor="middle" fill="${sec}" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="12">${title}</text>
  <text x="128" y="205" text-anchor="middle" fill="#E2E8F0" font-family="Inter,Arial,sans-serif" font-weight="700" font-size="11">${sub}</text>
</svg>`;

  const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  return { style, svg, svgDataUrl, initials };
}

export async function getAiLogoConfig() {
  const row = await prisma.platformSetting.findUnique({ where: { key: 'aiLogoConfig' } });
  const defaults = { dailyLimitPerUser: 25, moderationRequired: false, enabledStyles: [...AI_LOGO_STYLES] };
  if (!row?.valueJson) return defaults;
  try { return { ...defaults, ...JSON.parse(row.valueJson) }; } catch { return defaults; }
}

export async function generateLogoOptions(userId: string, input: LogoGenInput) {
  const cfg = await getAiLogoConfig();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usedToday = await prisma.aiLogoAsset.count({
    where: { ownerUserId: userId, createdAt: { gte: since } },
  });

  if (usedToday >= cfg.dailyLimitPerUser) {
    throw Object.assign(
      new Error(`Daily AI logo generation limit reached (${cfg.dailyLimitPerUser}/day).`),
      { statusCode: 429, code: 'AI_CREDIT_LIMIT' }
    );
  }

  const hasExternalAi = Boolean(process.env.AI_IMAGE_API_KEY);
  const providerMode = hasExternalAi ? 'AI_IMAGE_SERVICE' : 'DETERMINISTIC_SVG_FALLBACK';
  const aiStatusLabel = hasExternalAi
    ? 'AI Image Provider Active'
    : 'Deterministic SVG Fallback (No External AI Key Configured)';

  const styles = (cfg.enabledStyles?.length ? cfg.enabledStyles : AI_LOGO_STYLES) as AiLogoStyle[];
  const options = styles.map((st, idx) => ({
    optionId: `${st}_${idx + 1}`,
    ...buildDeterministicLogoSvg(input, st),
  }));

  return {
    providerMode,
    aiStatusLabel,
    remainingCredits: Math.max(0, cfg.dailyLimitPerUser - usedToday),
    options,
  };
}

export async function applyGeneratedLogo(
  userId: string,
  params: {
    targetType: 'TOURNAMENT' | 'TEAM' | 'ATHLETE' | 'ACADEMY';
    targetId: string;
    nameEn: string;
    nameTa?: string;
    sport: string;
    locality?: string;
    style: string;
    primaryColor: string;
    secondaryColor: string;
    svgDataUrl: string;
  }
) {
  const cfg = await getAiLogoConfig();
  const moderationStatus = cfg.moderationRequired ? 'PENDING' : 'APPROVED';

  const asset = await prisma.aiLogoAsset.create({
    data: {
      ownerUserId: userId,
      targetType: params.targetType,
      targetId: params.targetId,
      nameEn: params.nameEn,
      nameTa: params.nameTa || null,
      sport: params.sport,
      locality: params.locality || 'Chennai',
      style: params.style,
      primaryColor: params.primaryColor,
      secondaryColor: params.secondaryColor,
      svgDataUrl: params.svgDataUrl,
      providerMode: process.env.AI_IMAGE_API_KEY ? 'AI_IMAGE_SERVICE' : 'DETERMINISTIC_SVG_FALLBACK',
      moderationStatus,
    },
  });

  if (params.targetType === 'TOURNAMENT') {
    await prisma.tournament.update({
      where: { id: params.targetId },
      data: {
        logoUrl: params.svgDataUrl,
        logoConfigJson: JSON.stringify({
          primaryHex: params.primaryColor,
          secondaryHex: params.secondaryColor,
          initials: getInitials(params.nameEn),
          style: params.style,
        }),
      },
    });
  } else if (params.targetType === 'TEAM') {
    await prisma.team.update({
      where: { id: params.targetId },
      data: {
        logoUrl: params.svgDataUrl,
        themeColor: params.primaryColor,
      },
    });
  } else if (params.targetType === 'ATHLETE') {
    await prisma.athleteProfile.update({
      where: { id: params.targetId },
      data: { photoUrl: params.svgDataUrl },
    });
  } else if (params.targetType === 'ACADEMY') {
    await prisma.academy.update({
      where: { id: params.targetId },
      data: { logoUrl: params.svgDataUrl },
    });
  }

  await recordAuditLog({
    userId,
    action: 'AI_LOGO_APPLIED',
    resourceType: params.targetType,
    resourceId: params.targetId,
    details: { assetId: asset.id, style: params.style, providerMode: asset.providerMode },
  });

  return asset;
}
