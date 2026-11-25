export const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SPORTS_ADMIN: 'SPORTS_ADMIN',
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
  SCHEDULED: 'SCHEDULED',
  LIVE: 'LIVE',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
  ABANDONED: 'ABANDONED',
  CANCELLED: 'CANCELLED',
} as const;

export type MatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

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


