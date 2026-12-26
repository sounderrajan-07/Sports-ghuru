export type InviteTargetType = 'MATCH' | 'TEAM' | 'SERIES' | 'TOURNAMENT';
export type InviteRole = 'PLAYER' | 'CAPTAIN' | 'SCORER' | 'UMPIRE' | 'ORGANISER';
export type InviteState = 'INVITED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'REVOKED';

export const INVITE_DEFAULTS = {
  expiryHours: 72,
  maxResends: 3,
  organiserDailyLimit: 100,
  perNumberDailyLimit: 5,
  defaultCountryCode: '+91',
} as const;

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', minLen: 10, maxLen: 10 },
  { code: '+971', label: 'UAE (+971)', minLen: 8, maxLen: 9 },
  { code: '+65', label: 'Singapore (+65)', minLen: 8, maxLen: 8 },
  { code: '+60', label: 'Malaysia (+60)', minLen: 9, maxLen: 10 },
  { code: '+44', label: 'UK (+44)', minLen: 10, maxLen: 10 },
  { code: '+1', label: 'US / Canada (+1)', minLen: 10, maxLen: 10 },
] as const;

export interface MobileValidationResult {
  valid: boolean;
  countryCode: string;
  nationalNumber: string;
  e164: string;
  errorEn?: string;
  errorTa?: string;
}

export function validateInviteMobile(countryCodeInput: string, rawNumber: string): MobileValidationResult {
  const ccRaw = String(countryCodeInput || INVITE_DEFAULTS.defaultCountryCode).trim();
  const countryCode = ccRaw.startsWith('+') ? ccRaw : `+${ccRaw.replace(/\D/g, '')}`;
  const digits = String(rawNumber || '').replace(/\D/g, '');
  // Strip leading country code if user pasted full number with +91 / 91
  const ccDigits = countryCode.replace(/\D/g, '');
  const national =
    digits.length > 10 && digits.startsWith(ccDigits) ? digits.slice(ccDigits.length) : digits;

  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(national)) {
      return {
        valid: false,
        countryCode,
        nationalNumber: national,
        e164: '',
        errorEn: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
        errorTa: '6–9 la thodangura 10 digit Indian mobile number podunga.',
      };
    }
    return { valid: true, countryCode, nationalNumber: national, e164: `${countryCode}${national}` };
  }

  const preset = COUNTRY_CODES.find((c) => c.code === countryCode);
  const minLen = preset?.minLen ?? 7;
  const maxLen = preset?.maxLen ?? 15;
  if (national.length < minLen || national.length > maxLen) {
    return {
      valid: false,
      countryCode,
      nationalNumber: national,
      e164: '',
      errorEn: `Enter a valid ${minLen}–${maxLen} digit mobile number for ${countryCode}.`,
      errorTa: `${countryCode} ku sariyana ${minLen}–${maxLen} digit mobile number podunga.`,
    };
  }
  return { valid: true, countryCode, nationalNumber: national, e164: `${countryCode}${national}` };
}

export function maskInviteMobile(countryCode: string, nationalNumber: string): string {
  const clean = String(nationalNumber || '').replace(/\D/g, '');
  if (clean.length < 4) return `${countryCode || '+91'} ••••••`;
  const last4 = clean.slice(-4);
  return `${countryCode || '+91'} ${'•'.repeat(Math.max(4, clean.length - 4))}${last4}`;
}

export function humanInviteStatus(state?: string | null): string {
  const s = String(state || '').toUpperCase();
  const map: Record<string, string> = {
    INVITED: 'Pending',
    ACCEPTED: 'Accepted',
    DECLINED: 'Declined',
    EXPIRED: 'Expired',
    REVOKED: 'Cancelled',
  };
  return map[s] || 'Pending';
}

export function humanInviteRole(role?: string | null): string {
  const r = String(role || '').toUpperCase();
  const map: Record<string, string> = {
    PLAYER: 'Player',
    CAPTAIN: 'Captain',
    SCORER: 'Scorer',
    UMPIRE: 'Umpire / Referee',
    ORGANISER: 'Organiser',
  };
  return map[r] || 'Player';
}

export function formatInviteCountSummary(accepted: number, total: number): string {
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeAcc = Math.max(0, Number(accepted) || 0);
  return `${safeAcc}/${safeTotal} confirmed`;
}

export function isInviteExpired(expiresAt?: string | Date | null, now: Date = new Date()): boolean {
  if (!expiresAt) return false;
  const d = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return false;
  return d.getTime() <= now.getTime();
}

export function canResendInvite(params: {
  state?: string | null;
  resendCount?: number;
  maxResends?: number;
}): boolean {
  const st = String(params.state || '').toUpperCase();
  if (st === 'ACCEPTED' || st === 'REVOKED') return false;
  const count = Number(params.resendCount || 0);
  const max = Number(params.maxResends ?? INVITE_DEFAULTS.maxResends);
  return count < max;
}

export function buildInviteShareMessages(params: {
  targetTitle: string;
  team1Name?: string;
  team2Name?: string;
  teamName?: string;
  role: string;
  venue?: string;
  dateDMY?: string;
  acceptUrl: string;
}) {
  const roleLabel = humanInviteRole(params.role);
  const matchup =
    params.team1Name && params.team2Name
      ? `${params.team1Name} vs ${params.team2Name}`
      : params.targetTitle;
  const teamLine = params.teamName ? ` for ${params.teamName}` : '';
  const whereWhen = [params.dateDMY, params.venue].filter(Boolean).join(' · ');

  // Never include any mobile number in messages or URLs.
  const whatsappEn = [
    `🏏 You're invited to play on Sports Ghuru!`,
    `${matchup}${teamLine} (${roleLabel})`,
    whereWhen ? `📍 ${whereWhen}` : '',
    `Accept & claim your player card in 30s:`,
    params.acceptUrl,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappTa = [
    `🏏 Sports Ghuru-la ungalukku match invite!`,
    `${matchup}${teamLine} (${roleLabel})`,
    whereWhen ? `📍 ${whereWhen}` : '',
    `30 sec-la Accept panni unga player card claim pannunga:`,
    params.acceptUrl,
  ]
    .filter(Boolean)
    .join('\n');

  const smsEn = `Sports Ghuru invite: ${matchup} (${roleLabel})${whereWhen ? ` on ${whereWhen}` : ''}. Accept: ${params.acceptUrl}`;
  const smsTa = `Sports Ghuru invite: ${matchup} (${roleLabel}). Accept: ${params.acceptUrl}`;

  return {
    whatsappEn,
    whatsappTa,
    smsEn,
    smsTa,
    whatsappUrlEn: `https://wa.me/?text=${encodeURIComponent(whatsappEn)}`,
    whatsappUrlTa: `https://wa.me/?text=${encodeURIComponent(whatsappTa)}`,
    smsUrlEn: `sms:?&body=${encodeURIComponent(smsEn)}`,
    smsUrlTa: `sms:?&body=${encodeURIComponent(smsTa)}`,
  };
}

export function buildMatchIcsContent(params: {
  title: string;
  venue?: string;
  startIso?: string;
  durationHours?: number;
  url?: string;
}): string {
  const start = params.startIso ? new Date(params.startIso) : new Date(Date.now() + 86400_000);
  const safeStart = Number.isNaN(start.getTime()) ? new Date(Date.now() + 86400_000) : start;
  const end = new Date(safeStart.getTime() + (params.durationHours || 3) * 3600_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sports Ghuru//Match Invite//EN',
    'BEGIN:VEVENT',
    `UID:sg-${safeStart.getTime()}@sportsghuru.app`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(safeStart)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${params.title.replace(/\r?\n/g, ' ')}`,
    params.venue ? `LOCATION:${params.venue.replace(/\r?\n/g, ' ')}` : '',
    params.url ? `URL:${params.url}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}
