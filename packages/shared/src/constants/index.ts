export const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SPORTS_ADMIN: 'SPORTS_ADMIN',
  EDITOR: 'EDITOR',
  MODERATOR: 'MODERATOR',
  VIEWER: 'VIEWER',
  ACADEMY_OWNER: 'ACADEMY_OWNER',
  ACADEMY_STAFF: 'ACADEMY_STAFF',
  COACH: 'COACH',
  TOURNAMENT_ORGANISER: 'TOURNAMENT_ORGANISER',
  TEAM_MANAGER: 'TEAM_MANAGER',
  SCORER: 'SCORER',
  OFFICIAL: 'OFFICIAL',
  PARENT: 'PARENT',
  ATHLETE: 'ATHLETE',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ACADEMY_STATUS = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  CHANGES_REQUIRED: 'CHANGES_REQUIRED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export type AcademyStatus = (typeof ACADEMY_STATUS)[keyof typeof ACADEMY_STATUS];

export const TRIAL_STATUS = {
  PENDING: 'PENDING',
  CONTACTED: 'CONTACTED',
  CONFIRMED: 'CONFIRMED',
  RESCHEDULED: 'RESCHEDULED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  NO_SHOW: 'NO_SHOW',
  ENROLLED: 'ENROLLED',
  NOT_ENROLLED: 'NOT_ENROLLED',
} as const;

export type TrialStatus = (typeof TRIAL_STATUS)[keyof typeof TRIAL_STATUS];

export const SUBSCRIPTION_TIERS = {
  BASIC: 'BASIC',
  GROWTH: 'GROWTH',
  PREMIUM: 'PREMIUM',
} as const;

export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[keyof typeof SUBSCRIPTION_TIERS];

export const CHENNAI_LOCALITIES = [
  'Anna Nagar',
  'Velachery',
  'Adyar',
  'T. Nagar',
  'Mylapore',
  'Alwarpet',
  'Nungambakkam',
  'Mogappair',
  'Ambattur',
  'Porur',
  'Tambaram',
  'OMR / Thoraipakkam',
  'Perungudi',
  'Guindy',
  'Kotturpuram',
  'Kilpauk',
  'Besant Nagar',
] as const;

export const DEFAULT_SPORTS = [
  { id: 'cricket', name: 'Cricket', icon: 'cricket', slug: 'cricket' },
  { id: 'football', name: 'Football', icon: 'football', slug: 'football' },
  { id: 'badminton', name: 'Badminton', icon: 'badminton', slug: 'badminton' },
  { id: 'silambam', name: 'Silambam (சிலம்பம்)', icon: 'swords', slug: 'silambam' },
  { id: 'boxing', name: 'Boxing', icon: 'shield', slug: 'boxing' },
  { id: 'hockey', name: 'Hockey', icon: 'activity', slug: 'hockey' },
  { id: 'tennis', name: 'Tennis', icon: 'tennis', slug: 'tennis' },
  { id: 'basketball', name: 'Basketball', icon: 'basketball', slug: 'basketball' },
  { id: 'swimming', name: 'Swimming', icon: 'swimming', slug: 'swimming' },
  { id: 'athletics', name: 'Athletics', icon: 'running', slug: 'athletics' },
  { id: 'skating', name: 'Skating', icon: 'activity', slug: 'skating' },
  { id: 'archery', name: 'Archery', icon: 'shield', slug: 'archery' },
  { id: 'table-tennis', name: 'Table Tennis', icon: 'table-tennis', slug: 'table-tennis' },
  { id: 'volleyball', name: 'Volleyball', icon: 'volleyball', slug: 'volleyball' },
  { id: 'kabaddi', name: 'Kabaddi', icon: 'shield', slug: 'kabaddi' },
  { id: 'chess', name: 'Chess', icon: 'crown', slug: 'chess' },
  { id: 'martial-arts', name: 'Martial Arts', icon: 'swords', slug: 'martial-arts' },
  { id: 'gymnastics', name: 'Gymnastics', icon: 'activity', slug: 'gymnastics' },
  { id: 'taekwondo', name: 'Taekwondo', icon: 'shield', slug: 'taekwondo' },
  { id: 'weightlifting', name: 'Weightlifting', icon: 'activity', slug: 'weightlifting' },
] as const;

export const GIRLS_SPORTS_INITIATIVES = [
  { id: 'girls-selection-trials', label: '🎯 Girls Open Selection Trials', description: 'Zero entry fee district and state selection trials for U-13, U-15, U-19 and Senior girls.' },
  { id: 'female-coaches', label: '👩‍🏫 Certified Female Coaches', description: 'NIS, BWF, BCCI, and AIFF certified women coaches fostering safe, empowering training.' },
  { id: 'girls-only-batches', label: '🛡️ Girls-Only Batches & Safe Campus', description: 'Dedicated training slots with female physical trainers, secure locker rooms, and CCTV monitoring.' },
  { id: 'scholarships', label: '🏆 Girl Athlete Scholarships & Kits', description: 'Financial grants, tournament travel stipends, and free sports gear for rising grassroots stars.' },
] as const;

export const MATCH_STATUS = {
  DRAFT: 'DRAFT',
  SETUP: 'SETUP',
  LINEUP_CONFIRMED: 'LINEUP_CONFIRMED',
  READY: 'READY',
  SCHEDULED: 'SCHEDULED',
  LIVE: 'LIVE',
  PAUSED: 'PAUSED',
  INTERRUPTED: 'INTERRUPTED',
  COMPLETED: 'COMPLETED',
  RESULT_PENDING_APPROVAL: 'RESULT_PENDING_APPROVAL',
  VERIFIED: 'VERIFIED',
  ABANDONED: 'ABANDONED',
  CANCELLED: 'CANCELLED',
} as const;

export type MatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

export const RULE_PROFILE_TYPES = {
  OFFICIAL: 'OFFICIAL',
  COMPETITION: 'COMPETITION',
  LOCAL: 'LOCAL',
  FRIENDLY: 'FRIENDLY',
} as const;

export type RuleProfileType = (typeof RULE_PROFILE_TYPES)[keyof typeof RULE_PROFILE_TYPES];

export const LINEUP_PLAYER_STATUS = {
  STARTING: 'STARTING',
  SUBSTITUTE: 'SUBSTITUTE',
  ACTIVE: 'ACTIVE',
  REPLACED: 'REPLACED',
  RETIRED_HURT: 'RETIRED_HURT',
  RETIRED_OUT: 'RETIRED_OUT',
  DISMISSED: 'DISMISSED',
  SENT_OFF: 'SENT_OFF',
  DISQUALIFIED: 'DISQUALIFIED',
  OUT_ON_MAT: 'OUT_ON_MAT',
  INELIGIBLE: 'INELIGIBLE',
} as const;

export type LineupPlayerStatus = (typeof LINEUP_PLAYER_STATUS)[keyof typeof LINEUP_PLAYER_STATUS];

export const SCORING_SPORTS = [
  'Cricket',
  'Football',
  'Badminton',
  'Basketball',
  'Volleyball',
  'Tennis',
  'Kabaddi',
] as const;

export type ScoringSport = (typeof SCORING_SPORTS)[number];

export const CRICKET_FORMATS = {
  T10: { label: 'T10 (10 Overs)', overs: 10, maxInnings: 2 },
  T20: { label: 'T20 (20 Overs)', overs: 20, maxInnings: 2 },
  ODI: { label: 'ODI (50 Overs)', overs: 50, maxInnings: 2 },
  TEST: { label: 'Test / Multi-Day', overs: 90, maxInnings: 4 },
  CUSTOM: { label: 'Custom Overs', overs: 15, maxInnings: 2 },
} as const;

export const PLAYER_REGIONS = [
  'Chennai Central',
  'Chennai North',
  'Chennai South',
  'Chennai West',
  'OMR / ECR Corridor',
  'Coimbatore & West TN',
  'Madurai & South TN',
  'Trichy & Delta',
  'Salem & North-West TN',
  'Other India / International',
] as const;

export const LEGEND_AVATARS = [
  { id: 'dhoni-7', name: 'MS Dhoni', nickname: 'Captain Cool', sport: 'Cricket', jersey: 7, gradient: 'from-amber-400 via-yellow-500 to-orange-600', gradientCss: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 50%, #ea580c 100%)', badge: 'Finisher & WK', emoji: '🏏' },
  { id: 'kohli-18', name: 'Virat Kohli', nickname: 'Chase Master', sport: 'Cricket', jersey: 18, gradient: 'from-red-500 via-rose-600 to-amber-500', gradientCss: 'linear-gradient(135deg, #ef4444 0%, #e11d48 55%, #f59e0b 100%)', badge: 'Run Machine', emoji: '🏏' },
  { id: 'rohit-45', name: 'Rohit Sharma', nickname: 'Hitman', sport: 'Cricket', jersey: 45, gradient: 'from-blue-500 via-indigo-600 to-sky-400', gradientCss: 'linear-gradient(135deg, #3b82f6 0%, #4f46e5 55%, #38bdf8 100%)', badge: 'Power Opener', emoji: '🏏' },
  { id: 'ashwin-99', name: 'R. Ashwin', nickname: 'Carrom Master', sport: 'Cricket', jersey: 99, gradient: 'from-emerald-400 via-teal-500 to-cyan-600', gradientCss: 'linear-gradient(135deg, #34d399 0%, #14b8a6 55%, #0891b2 100%)', badge: 'Spin Tactician', emoji: '🏏' },
  { id: 'mandhana-18', name: 'Smriti Mandhana', nickname: 'Graceful Leftie', sport: 'Cricket', jersey: 18, gradient: 'from-pink-500 via-rose-500 to-purple-600', gradientCss: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 55%, #9333ea 100%)', badge: 'Opening Star', emoji: '🏏' },
  { id: 'chhetri-11', name: 'Sunil Chhetri', nickname: 'Captain Fantastic', sport: 'Football', jersey: 11, gradient: 'from-cyan-400 via-blue-600 to-indigo-700', gradientCss: 'linear-gradient(135deg, #22d3ee 0%, #2563eb 55%, #4338ca 100%)', badge: 'Goal Legend', emoji: '⚽' },
  { id: 'messi-10', name: 'Lionel Messi', nickname: 'La Pulga', sport: 'Football', jersey: 10, gradient: 'from-sky-400 via-blue-500 to-indigo-600', gradientCss: 'linear-gradient(135deg, #38bdf8 0%, #3b82f6 55%, #4f46e5 100%)', badge: 'Playmaker GOAT', emoji: '⚽' },
  { id: 'sindhu-1', name: 'P.V. Sindhu', nickname: 'Smash Queen', sport: 'Badminton', jersey: 1, gradient: 'from-fuchsia-500 via-purple-600 to-indigo-600', gradientCss: 'linear-gradient(135deg, #d946ef 0%, #9333ea 55%, #4f46e5 100%)', badge: '2x Olympic Medalist', emoji: '🏸' },
  { id: 'lakshya-12', name: 'Lakshya Sen', nickname: 'Shuttle Ace', sport: 'Badminton', jersey: 12, gradient: 'from-teal-400 via-emerald-500 to-green-600', gradientCss: 'linear-gradient(135deg, #2dd4bf 0%, #10b981 55%, #16a34a 100%)', badge: 'Net Maestro', emoji: '🏸' },
  { id: 'narwal-9', name: 'Pardeep Narwal', nickname: 'Dubki King', sport: 'Kabaddi', jersey: 9, gradient: 'from-orange-500 via-amber-600 to-red-600', gradientCss: 'linear-gradient(135deg, #f97316 0%, #d97706 55%, #dc2626 100%)', badge: 'Raid Machine', emoji: '🤼' },
  { id: 'marykom-1', name: 'M.C. Mary Kom', nickname: 'Magnificent', sport: 'Boxing', jersey: 1, gradient: 'from-orange-500 via-red-600 to-rose-700', gradientCss: 'linear-gradient(135deg, #f97316 0%, #dc2626 55%, #be123c 100%)', badge: 'World Champion', emoji: '🥊' },
  { id: 'neeraj-87', name: 'Neeraj Chopra', nickname: 'Golden Arm', sport: 'Athletics', jersey: 87, gradient: 'from-yellow-400 via-amber-500 to-emerald-600', gradientCss: 'linear-gradient(135deg, #facc15 0%, #f59e0b 55%, #059669 100%)', badge: 'Olympic Gold', emoji: '🏃' },
  { id: 'anand-64', name: 'V. Anand', nickname: 'Lightning Kid', sport: 'Chess', jersey: 64, gradient: 'from-slate-400 via-blue-500 to-emerald-400', gradientCss: 'linear-gradient(135deg, #94a3b8 0%, #3b82f6 55%, #34d399 100%)', badge: '5x World Champion', emoji: '♟️' },
  { id: 'sreejesh-16', name: 'PR Sreejesh', nickname: 'The Wall', sport: 'Hockey', jersey: 16, gradient: 'from-blue-600 via-cyan-500 to-teal-500', gradientCss: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 55%, #14b8a6 100%)', badge: 'Olympic Wall', emoji: '🏑' },
  { id: 'bopanna-8', name: 'Rohan Bopanna', nickname: 'Ace Veteran', sport: 'Tennis', jersey: 8, gradient: 'from-lime-400 via-emerald-500 to-teal-600', gradientCss: 'linear-gradient(135deg, #a3e635 0%, #10b981 55%, #0d9488 100%)', badge: 'Grand Slam Champ', emoji: '🎾' },
  { id: 'lebron-23', name: 'LeBron James', nickname: 'King James', sport: 'Basketball', jersey: 23, gradient: 'from-purple-600 via-amber-500 to-yellow-500', gradientCss: 'linear-gradient(135deg, #9333ea 0%, #f59e0b 55%, #eab308 100%)', badge: 'Court Monarch', emoji: '🏀' },
  { id: 'sharath-1', name: 'Sharath Kamal', nickname: 'Paddle Legend', sport: 'Table Tennis', jersey: 1, gradient: 'from-rose-500 via-red-500 to-orange-500', gradientCss: 'linear-gradient(135deg, #f43f5e 0%, #ef4444 55%, #f97316 100%)', badge: 'CWG Gold Star', emoji: '🏓' },
  { id: 'deepika-1', name: 'Deepika Kumari', nickname: 'Bullseye Queen', sport: 'Archery', jersey: 1, gradient: 'from-emerald-500 via-green-600 to-lime-500', gradientCss: 'linear-gradient(135deg, #10b981 0%, #16a34a 55%, #84cc16 100%)', badge: 'Precision Archer', emoji: '🏹' },
  { id: 'srihari-50', name: 'Srihari Nataraj', nickname: 'Aqua Flash', sport: 'Swimming', jersey: 50, gradient: 'from-cyan-500 via-sky-500 to-blue-600', gradientCss: 'linear-gradient(135deg, #06b6d4 0%, #0ea5e9 55%, #2563eb 100%)', badge: 'Olympian Swimmer', emoji: '🏊' },
  { id: 'silambam-1', name: 'Tamil Veeran', nickname: 'Kambu Master', sport: 'Silambam (சிலம்பம்)', jersey: 1, gradient: 'from-amber-500 via-red-600 to-yellow-500', gradientCss: 'linear-gradient(135deg, #f59e0b 0%, #dc2626 55%, #eab308 100%)', badge: 'Heritage Warrior', emoji: '🥢' },
] as const;

export const PROFILE_THEMES = [
  {
    id: 'EMERALD_STRIKER',
    name: 'Emerald Striker',
    cardBg: 'from-emerald-950/90 via-slate-900 to-slate-950',
    cardCss: 'linear-gradient(135deg, #064e3b 0%, #0f172a 55%, #022c22 100%)',
    swatchCss: 'linear-gradient(135deg, #10b981 0%, #059669 50%, #064e3b 100%)',
    border: 'border-emerald-500/50',
    borderHex: '#10b981',
    accent: 'text-emerald-400',
    accentHex: '#34d399',
    pill: 'bg-emerald-500 text-slate-950',
  },
  {
    id: 'GOLD_CHAMPION',
    name: 'Yellow Army Gold',
    cardBg: 'from-amber-950/80 via-slate-900 to-slate-950',
    cardCss: 'linear-gradient(135deg, #78350f 0%, #1e1b18 55%, #451a03 100%)',
    swatchCss: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 55%, #b45309 100%)',
    border: 'border-amber-400/60',
    borderHex: '#fbbf24',
    accent: 'text-amber-400',
    accentHex: '#fbbf24',
    pill: 'bg-amber-400 text-slate-950',
  },
  {
    id: 'ROYAL_CHALLENGER',
    name: 'Royal Crimson',
    cardBg: 'from-red-950/80 via-slate-900 to-slate-950',
    cardCss: 'linear-gradient(135deg, #7f1d1d 0%, #18181b 55%, #450a0a 100%)',
    swatchCss: 'linear-gradient(135deg, #ef4444 0%, #dc2626 55%, #991b1b 100%)',
    border: 'border-red-500/60',
    borderHex: '#ef4444',
    accent: 'text-red-400',
    accentHex: '#f87171',
    pill: 'bg-red-500 text-white',
  },
  {
    id: 'BLUE_TIGERS',
    name: 'Blue Tigers',
    cardBg: 'from-blue-950/90 via-slate-900 to-slate-950',
    cardCss: 'linear-gradient(135deg, #1e3a8a 0%, #0f172a 55%, #172554 100%)',
    swatchCss: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 55%, #1e40af 100%)',
    border: 'border-blue-500/60',
    borderHex: '#3b82f6',
    accent: 'text-blue-400',
    accentHex: '#60a5fa',
    pill: 'bg-blue-500 text-white',
  },
  {
    id: 'VEERA_MAGAL',
    name: 'Veera Magal',
    cardBg: 'from-pink-950/80 via-purple-950/40 to-slate-950',
    cardCss: 'linear-gradient(135deg, #831843 0%, #3b0764 55%, #1e1b4b 100%)',
    swatchCss: 'linear-gradient(135deg, #ec4899 0%, #a855f7 55%, #6366f1 100%)',
    border: 'border-pink-500/60',
    borderHex: '#ec4899',
    accent: 'text-pink-400',
    accentHex: '#f472b6',
    pill: 'bg-pink-500 text-white',
  },
] as const;

/**
 * Strips non-digits from mobile input; removes leading 91/+91 or 0 if pasted as 11-12 digits,
 * and strictly caps output at 10 digits so 10+ digit numbers cannot enter invite fields.
 */
export function sanitizeMobileDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

/**
 * Validates that an invited player's mobile number is an authentic 10-digit Indian mobile number
 * (starts with 6-9, not all identical digits, and never more or fewer than 10 digits).
 */
export function validateIndianMobile(raw: string): { valid: boolean; digits: string; error?: string } {
  const trimmed = String(raw || '').trim();
  const allDigits = trimmed.replace(/\D/g, '');
  const isPrefixed11or12 =
    (allDigits.length === 12 && allDigits.startsWith('91') && /^[6-9]/.test(allDigits.slice(2))) ||
    (allDigits.length === 11 && allDigits.startsWith('0') && /^[6-9]/.test(allDigits.slice(1)));

  if (allDigits.length > 10 && !isPrefixed11or12) {
    return {
      valid: false,
      digits: allDigits,
      error: `Invalid mobile number (${allDigits.length} digits). Only an exact 10-digit mobile number is allowed.`,
    };
  }

  const digits = sanitizeMobileDigits(trimmed);
  if (digits.length !== 10) {
    return {
      valid: false,
      digits,
      error: `Enter an exact 10-digit mobile number (currently ${digits.length}/10 digits).`,
    };
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      digits,
      error: 'Mobile number must be 10 digits starting with 6, 7, 8, or 9.',
    };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      valid: false,
      digits,
      error: 'Enter a valid mobile number (repeated single digits are not allowed).',
    };
  }
  return { valid: true, digits };
}

export interface TournamentFormatOption {
  code: string;
  label: string;
  description: string;
}

export const TOURNAMENT_FORMATS_BY_SPORT: Record<string, TournamentFormatOption[]> = {
  Cricket: [
    { code: 'LEAGUE', label: 'League Stage', description: 'Round-robin group table leading to standings' },
    { code: 'KNOCKOUT', label: 'Knockout Cup', description: 'Single-elimination bracket matches' },
    { code: 'GROUP_STAGE', label: 'Group Stage', description: 'Dual groups (A & B) with group fixtures' },
    { code: 'SUPER_LEAGUE', label: 'Super League', description: 'Points-based championship table' },
    { code: 'ROUND_ROBIN', label: 'Round Robin', description: 'Every team plays all opponents once' },
  ],
  Football: [
    { code: 'LEAGUE', label: 'League Championship', description: 'Full season league standings (3 pts win / 1 pt draw)' },
    { code: 'KNOCKOUT', label: 'Knockout Tie', description: 'Elimination bracket with extra time & penalties' },
    { code: 'GROUP_STAGE', label: 'Group Stage', description: 'Groups A & B qualifier round-robin' },
    { code: 'TWO_LEG_AGGREGATE', label: 'Two-Leg Aggregate', description: 'Home & Away aggregate goal differential tie' },
  ],
  Basketball: [
    { code: 'LEAGUE', label: 'League', description: 'FIBA points-table season format' },
    { code: 'KNOCKOUT', label: 'Knockout Bracket', description: 'Single-elimination championship tree' },
    { code: 'GROUP_STAGE', label: 'Group Stage', description: 'Pool A & Pool B round-robin groups' },
  ],
  Volleyball: [
    { code: 'LEAGUE', label: 'League', description: 'FIVB set-ratio ranked standings' },
    { code: 'KNOCKOUT', label: 'Knockout', description: 'Elimination best-of-5 / best-of-3 ties' },
    { code: 'GROUP_STAGE', label: 'Group Stage', description: 'Two-pool group matches' },
  ],
  Kabaddi: [
    { code: 'LEAGUE', label: 'League', description: 'Pro-style league table with score difference' },
    { code: 'KNOCKOUT', label: 'Knockout', description: 'Direct elimination mat clashes' },
    { code: 'GROUP_STAGE', label: 'Group Stage', description: 'Pool A & Pool B round-robin groups' },
  ],
  Badminton: [
    { code: 'SINGLES_DRAW', label: 'Singles Draw', description: 'Individual player elimination bracket' },
    { code: 'DOUBLES_DRAW', label: 'Doubles Draw', description: 'Doubles pairing elimination bracket' },
    { code: 'KNOCKOUT', label: 'Knockout', description: 'Direct BWF elimination bracket' },
    { code: 'LEAGUE', label: 'Club League', description: 'Team/player league fixtures' },
    { code: 'GROUP_PLUS_KNOCKOUT', label: 'Group + Knockout', description: 'Pool round-robin followed by Finals' },
  ],
  Tennis: [
    { code: 'SINGLES_DRAW', label: 'Singles Draw', description: 'Seeded singles elimination draw' },
    { code: 'DOUBLES_DRAW', label: 'Doubles Draw', description: 'Seeded doubles elimination draw' },
    { code: 'KNOCKOUT', label: 'Knockout', description: 'Single-elimination tournament tree' },
    { code: 'ROUND_ROBIN', label: 'Round Robin', description: 'ATP-style round-robin pool table' },
    { code: 'LEAGUE', label: 'League', description: 'Club tennis match-play league' },
  ],
};

export function getTournamentFormatsForSport(sport?: string): TournamentFormatOption[] {
  if (sport && TOURNAMENT_FORMATS_BY_SPORT[sport]) {
    return TOURNAMENT_FORMATS_BY_SPORT[sport];
  }
  return TOURNAMENT_FORMATS_BY_SPORT.Cricket;
}



