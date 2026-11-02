export const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SPORTS_ADMIN: 'SPORTS_ADMIN',
  ACADEMY_OWNER: 'ACADEMY_OWNER',
  ACADEMY_STAFF: 'ACADEMY_STAFF',
  COACH: 'COACH',
  TOURNAMENT_ORGANISER: 'TOURNAMENT_ORGANISER',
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
  { id: 'tennis', name: 'Tennis', icon: 'tennis', slug: 'tennis' },
  { id: 'basketball', name: 'Basketball', icon: 'basketball', slug: 'basketball' },
  { id: 'swimming', name: 'Swimming', icon: 'swimming', slug: 'swimming' },
  { id: 'athletics', name: 'Athletics', icon: 'running', slug: 'athletics' },
  { id: 'table-tennis', name: 'Table Tennis', icon: 'table-tennis', slug: 'table-tennis' },
  { id: 'volleyball', name: 'Volleyball', icon: 'volleyball', slug: 'volleyball' },
  { id: 'kabaddi', name: 'Kabaddi', icon: 'shield', slug: 'kabaddi' },
  { id: 'chess', name: 'Chess', icon: 'crown', slug: 'chess' },
  { id: 'martial-arts', name: 'Martial Arts', icon: 'swords', slug: 'martial-arts' },
] as const;

