import { z } from 'zod';
import {
  USER_ROLES,
  ACADEMY_STATUS,
  TRIAL_STATUS,
  SUBSCRIPTION_TIERS,
  validateIndianMobile,
} from '../constants/index.js';

/**
 * URL hardening shared by every user-supplied link/image field.
 * Blocks `javascript:`, `vbscript:` and `data:text/html` payloads that would
 * otherwise be stored and later rendered inside an href (stored XSS).
 */
export function isSafeHttpUrl(value: string): boolean {
  if (!value) return true;
  if (/^\s*(javascript|vbscript|data:text\/html|file):/i.test(value)) return false;
  return /^https?:\/\/[^\s]+$/i.test(value);
}

export function isSafeAssetUrl(value: string): boolean {
  if (!value) return true;
  if (/^\s*(javascript|vbscript|data:text\/html|file):/i.test(value)) return false;
  if (/^https?:\/\/[^\s]+$/i.test(value)) return true;
  // Locally uploaded assets and base64 image previews are legitimate.
  if (/^\/(?!\/)[^\s]*$/.test(value)) return true;
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(value)) return true;
  return false;
}

const httpUrl = (message: string, max = 300) =>
  z.string().max(max, message).refine(isSafeHttpUrl, { message });

const assetUrl = (message: string, max = 2_000_000) =>
  z.string().max(max, message).refine(isSafeAssetUrl, { message });


export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100, 'Full name is too long'),
  email: z.string().email('Please enter a valid email address').max(160, 'Email is too long'),
  phone: z.string().refine((val) => validateIndianMobile(val).valid, {
    message: 'Please enter a valid 10-digit Indian mobile number (starting with 6-9, no 10+ digits)',
  }),
  // bcrypt only considers the first 72 bytes; a hard max prevents silent
  // truncation and unbounded hashing work.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters')
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
      message: 'Password must include both letters and numbers',
    }),
  role: z.enum([
    USER_ROLES.PARENT,
    USER_ROLES.ATHLETE,
    USER_ROLES.ACADEMY_OWNER,
    USER_ROLES.COACH,
    USER_ROLES.TOURNAMENT_ORGANISER,
  ]),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const academyLocationSchema = z.object({
  branchName: z.string().min(2, 'Branch name is required'),
  addressLine1: z.string().min(5, 'Address is required'),
  locality: z.string().min(2, 'Locality is required'),
  city: z.string().default('Chennai'),
  pinCode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const academyCreateSchema = z.object({
  name: z.string().min(2, 'Academy name is required'),
  tagline: z.string().optional(),
  description: z.string().min(20, 'Please provide at least a short description (20+ chars)'),
  primaryPhone: z.string().min(10, 'Contact phone is required'),
  primaryEmail: z.string().email('Valid contact email is required'),
  website: httpUrl('Website must be a valid http(s) URL').optional().or(z.literal('')),
  sports: z.array(z.string()).min(1, 'Select at least one sport'),
  ageGroups: z.array(z.string()).min(1, 'Specify at least one age category'),
  monthlyFeeMin: z.number().nonnegative().optional(),
  monthlyFeeMax: z.number().nonnegative().optional(),
  hasFreeTrial: z.boolean().default(true),
  facilities: z.array(z.string()).optional(),
  locations: z.array(academyLocationSchema).min(1, 'Provide at least one location'),
  logoUrl: assetUrl('Logo URL must be an http(s) link or uploaded image').optional(),
  coverImageUrl: assetUrl('Cover image URL must be an http(s) link or uploaded image').optional(),
});

export type AcademyCreateInput = z.infer<typeof academyCreateSchema>;

export const trialRequestSchema = z.object({
  academyId: z.string().min(1, 'Academy ID is required'),
  sport: z.string().min(1, 'Sport is required'),
  guardianName: z.string().min(2, 'Guardian/Customer name is required'),
  guardianPhone: z.string().min(10, 'Valid 10-digit phone number is required'),
  guardianEmail: z.string().email('Valid email is required'),
  participantName: z.string().min(2, 'Participant name is required'),
  participantAge: z.coerce.number().int().min(3).max(99, 'Age must be between 3 and 99'),
  preferredDate: z.string().min(1, 'Preferred trial date is required'),
  preferredTimeSlot: z.string().min(1, 'Preferred time slot is required'),
  message: z.string().optional(),
  guardianConsent: z.boolean().refine((val) => val === true, {
    message: 'Guardian consent is required',
  }),
});

export type TrialRequestInput = z.infer<typeof trialRequestSchema>;

export const trialStatusUpdateSchema = z.object({
  status: z.enum([
    TRIAL_STATUS.PENDING,
    TRIAL_STATUS.CONTACTED,
    TRIAL_STATUS.CONFIRMED,
    TRIAL_STATUS.RESCHEDULED,
    TRIAL_STATUS.COMPLETED,
    TRIAL_STATUS.CANCELLED,
    TRIAL_STATUS.NO_SHOW,
  ]),
  notes: z.string().optional(),
  confirmedDate: z.string().optional(),
  confirmedTimeSlot: z.string().optional(),
  cancellationReason: z.string().optional(),
});

export type TrialStatusUpdateInput = z.infer<typeof trialStatusUpdateSchema>;

export const trialEnrolmentSchema = z.object({
  enrolmentOutcome: z.enum([TRIAL_STATUS.ENROLLED, TRIAL_STATUS.NOT_ENROLLED]),
  enrolledBatch: z.string().optional(),
  enrolledDate: z.string().optional(),
  feedbackNotes: z.string().optional(),
});

export type TrialEnrolmentInput = z.infer<typeof trialEnrolmentSchema>;

export const subscriptionCheckoutSchema = z.object({
  tier: z.enum([
    SUBSCRIPTION_TIERS.BASIC,
    SUBSCRIPTION_TIERS.GROWTH,
    SUBSCRIPTION_TIERS.PREMIUM,
  ]),
  academyId: z.string().min(1, 'Academy ID is required'),
  billingInterval: z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY'),
});

export const subscriptionVerifySchema = z.object({
  academyId: z.string().min(1, 'Academy ID is required'),
  razorpayOrderId: z.string().min(6, 'Razorpay order id is required').max(120),
  razorpayPaymentId: z.string().min(6, 'Razorpay payment id is required').max(120),
  razorpaySignature: z.string().max(256).optional(),
  tier: z.enum([
    SUBSCRIPTION_TIERS.BASIC,
    SUBSCRIPTION_TIERS.GROWTH,
    SUBSCRIPTION_TIERS.PREMIUM,
  ]),
});

export type SubscriptionVerifyInput = z.infer<typeof subscriptionVerifySchema>;


export type SubscriptionCheckoutInput = z.infer<typeof subscriptionCheckoutSchema>;

export const tournamentCreateSchema = z
  .object({
    title: z.string().min(3, 'Tournament title required'),
    nameTa: z.string().max(160).optional().nullable(),
    sport: z.string().min(2, 'Sport required'),
    description: z.string().min(20, 'Description required (at least 20 characters)'),
    descriptionTa: z.string().max(3000).optional().nullable(),
    category: z.string().max(60).optional(),
    venue: z.string().min(3, 'Venue required'),
    locality: z.string().max(100).optional().nullable(),
    city: z.string().default('Chennai'),
    mapUrl: httpUrl('Map link must be an http(s) URL', 500).optional().nullable().or(z.literal('')),
    logoUrl: assetUrl('Logo URL must be an http(s) link or uploaded image').optional().nullable(),
    logoConfig: z.record(z.string(), z.any()).optional().nullable(),
    organiserContactName: z.string().max(100).optional().nullable(),
    organiserPhone: z.string().max(20).optional().nullable(),
    showContactToRegistered: z.boolean().default(false).optional(),
    startDate: z.string().min(1, 'Start date required'),
    endDate: z.string().min(1, 'End date required'),
    registrationDeadline: z.string().min(1, 'Deadline required'),
    registrationMode: z.enum(['FIXED_TEAMS', 'OPEN_LIVE']).default('OPEN_LIVE').optional(),
    entryFeeInr: z.number().nonnegative().default(0),
    reEntryFeeInr: z.number().nonnegative().default(0).optional(),
    feeIncludes: z.array(z.string().max(80)).max(20).optional(),
    paymentMethodNote: z.string().max(300).optional().nullable(),
    prizes: z.record(z.string(), z.any()).optional().nullable(),
    categories: z.array(z.string()).min(1, 'At least one category required'),
    maxParticipants: z.number().int().positive().default(32),
    rules: z.string().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'UPCOMING', 'ONGOING', 'LIVE', 'COMPLETED', 'CANCELLED']).optional(),
    competitionFormat: z
      .enum(['KNOCKOUT', 'LEAGUE', 'ROUND_ROBIN', 'GROUP_STAGE', 'GROUP_PLUS_KNOCKOUT', 'SUPER_LEAGUE', 'TWO_LEG_AGGREGATE', 'SINGLES_DRAW', 'DOUBLES_DRAW'])
      .default('KNOCKOUT'),
    matchFormat: z.string().max(40).optional(),
    prizePool: z.string().max(80).optional(),
    bannerColor: z.enum(['BLUE', 'EMERALD', 'AMBER', 'ROSE', 'PURPLE']).optional(),
    pointsForWin: z.number().int().min(0).max(10).default(3),
    pointsForDraw: z.number().int().min(0).max(5).default(1),
    pointsForLoss: z.number().int().min(0).max(5).default(0),
    registrationOpen: z.boolean().default(true),
    committeeDirectEntryStage: z.enum(['QUARTER_FINAL', 'SEMI_FINAL']).optional().nullable(),
    reEntryEnabled: z.boolean().default(false).optional(),
    reEntryMaxPerTeam: z.number().int().min(1).max(3).default(1).optional(),
    reEntryCutoffStage: z.enum(['ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL']).optional().nullable(),
    draftStep: z.number().int().min(1).max(8).optional(),
    draftData: z.record(z.string(), z.any()).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const start = Date.parse(data.startDate);
    const end = Date.parse(data.endDate);
    const deadline = Date.parse(data.registrationDeadline);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end < start) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date must be on or after the start date' });
    }
    if (!Number.isNaN(start) && !Number.isNaN(deadline) && deadline > start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationDeadline'],
        message: 'Registration deadline must be on or before the start date',
      });
    }
  });

export const tournamentDraftSchema = z.object({
  title: z.string().max(160).optional(),
  nameTa: z.string().max(160).optional().nullable(),
  sport: z.string().min(2).max(40).default('Cricket'),
  description: z.string().max(3000).optional().nullable(),
  descriptionTa: z.string().max(3000).optional().nullable(),
  category: z.string().max(60).optional().nullable(),
  venue: z.string().max(200).optional().nullable(),
  locality: z.string().max(100).optional().nullable(),
  city: z.string().max(80).default('Chennai'),
  mapUrl: httpUrl('Map link must be an http(s) URL', 500).optional().nullable().or(z.literal('')),
  logoUrl: assetUrl('Logo URL must be an http(s) link or uploaded image').optional().nullable(),
  logoConfig: z.record(z.string(), z.any()).optional().nullable(),
  organiserContactName: z.string().max(100).optional().nullable(),
  organiserPhone: z.string().max(20).optional().nullable(),
  showContactToRegistered: z.boolean().optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  registrationDeadline: z.string().max(30).optional(),
  registrationMode: z.enum(['FIXED_TEAMS', 'OPEN_LIVE']).optional(),
  entryFeeInr: z.number().nonnegative().optional(),
  reEntryFeeInr: z.number().nonnegative().optional(),
  feeIncludes: z.array(z.string().max(80)).max(20).optional(),
  paymentMethodNote: z.string().max(300).optional().nullable(),
  prizes: z.record(z.string(), z.any()).optional().nullable(),
  categories: z.array(z.string()).optional(),
  maxParticipants: z.number().int().positive().optional(),
  rules: z.string().optional().nullable(),
  competitionFormat: z
    .enum(['KNOCKOUT', 'LEAGUE', 'ROUND_ROBIN', 'GROUP_STAGE', 'GROUP_PLUS_KNOCKOUT', 'SUPER_LEAGUE', 'TWO_LEG_AGGREGATE', 'SINGLES_DRAW', 'DOUBLES_DRAW'])
    .optional(),
  matchFormat: z.string().max(40).optional().nullable(),
  prizePool: z.string().max(80).optional().nullable(),
  bannerColor: z.enum(['BLUE', 'EMERALD', 'AMBER', 'ROSE', 'PURPLE']).optional(),
  pointsForWin: z.number().int().min(0).max(10).optional(),
  pointsForDraw: z.number().int().min(0).max(5).optional(),
  pointsForLoss: z.number().int().min(0).max(5).optional(),
  registrationOpen: z.boolean().optional(),
  committeeDirectEntryStage: z.enum(['QUARTER_FINAL', 'SEMI_FINAL']).optional().nullable(),
  reEntryEnabled: z.boolean().optional(),
  reEntryMaxPerTeam: z.number().int().min(1).max(3).optional(),
  reEntryCutoffStage: z.enum(['ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL']).optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'UPCOMING', 'ONGOING', 'LIVE', 'COMPLETED', 'CANCELLED']).optional(),
  draftStep: z.number().int().min(1).max(8).optional(),
  draftData: z.record(z.string(), z.any()).optional().nullable(),
});

export type TournamentDraftInput = z.infer<typeof tournamentDraftSchema>;

export type TournamentCreateInput = z.infer<typeof tournamentCreateSchema>;

export const athleteProfileSchema = z.object({
  displayName: z.string().min(2, 'Display name is required').max(80, 'Display name is too long'),
  photoUrl: assetUrl('Photo must be an http(s) link or uploaded image').optional().nullable(),
  coverImageUrl: assetUrl('Cover image must be an http(s) link or uploaded image').optional().nullable(),
  ageCategory: z.string().min(2, 'Age category is required').default('Open'),
  gender: z.enum(['Male', 'Female', 'Other']).default('Male'),
  country: z.string().default('India'),
  city: z.string().default('Chennai'),
  locality: z.string().max(120).optional().nullable(),
  playerRegion: z.string().max(120).optional().nullable(),
  contactPhone: z.string().max(20).optional().nullable(),
  contactEmail: z.string().email('Invalid email').optional().or(z.literal('')).nullable(),
  avatarPreset: z.string().max(60).optional().nullable(),
  profileTheme: z.string().default('EMERALD_STRIKER'),
  jerseyNumber: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().min(0).max(999).nullable().optional()
  ),
  interestedSports: z.array(z.string()).default([]),
  dominantSide: z.string().max(40).optional().nullable(),
  fitnessLevel: z.string().default('Club Level'),
  playingMotto: z.string().max(160).optional().nullable(),
  careerStatus: z.string().default('ACTIVE'),
  bio: z.string().max(2000).optional().nullable(),
  isMinor: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  academyId: z.string().optional().nullable(),
  coachName: z.string().optional().nullable(),
});

export const athleteSportProfileSchema = z.object({
  sport: z.string().min(2, 'Sport is required'),
  playingRole: z.string().min(2, 'Playing role or position is required'),
  battingStyle: z.string().optional(),
  bowlingStyle: z.string().optional(),
  preferredFoot: z.string().optional(),
  playingHand: z.string().optional(),
  eventDiscipline: z.string().optional(),
  personalBest: z.string().optional(),
  experienceYears: z.coerce.number().int().min(0).max(50).default(1),
  achievements: z.array(z.string()).default([]),
});

export const teamCreateSchema = z.object({
  name: z.string().min(2, 'Team name is required'),
  shortCode: z.string().min(2).max(6, 'Short code must be 2-6 characters'),
  sport: z.string().min(2, 'Sport is required'),
  city: z.string().default('Chennai'),
  homeGround: z.string().optional().nullable(),
  logoUrl: assetUrl('Logo must be an http(s) link or uploaded image').optional().nullable(),
  motto: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  coachName: z.string().optional().nullable(),
  themeColor: z.string().default('EMERALD_STRIKER'),
  sportDetails: z.record(z.string(), z.any()).default({}),
  academyId: z.string().optional().nullable(),
  captainName: z.string().optional().nullable(),
  viceCaptainName: z.string().optional().nullable(),
  requireRegisteredMembers: z.boolean().optional(),
  roster: z.array(z.object({
    playerName: z.string().min(2),
    role: z.string().default('Player'),
    jerseyNumber: z.coerce.number().int().optional().nullable(),
    athleteProfileId: z.string().optional().nullable(),
    userId: z.string().optional().nullable(),
    usernameOrPhone: z.string().optional().nullable(),
    isPhoneInvite: z.boolean().optional(),
    isActive: z.boolean().default(true).optional(),
    eligibilityStatus: z.enum(['ELIGIBLE', 'INJURED', 'SUSPENDED', 'INACTIVE']).default('ELIGIBLE').optional(),
  }).superRefine((member, ctx) => {
    const looksNumeric = Boolean(member.usernameOrPhone && /^\+?\d+$/.test(member.usernameOrPhone.trim()));
    if ((member.isPhoneInvite || (!member.userId && !member.athleteProfileId && looksNumeric)) && member.usernameOrPhone) {
      const check = validateIndianMobile(member.usernameOrPhone);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['usernameOrPhone'],
          message: check.error || 'Invited phone number must be a valid 10-digit mobile number',
        });
      }
    }
  })).default([]),
});

export const lineupPlayerSchema = z.object({
  playerName: z.string().min(2),
  athleteProfileId: z.string().optional().nullable(),
  userId: z.string().optional().nullable(),
  usernameOrPhone: z.string().optional().nullable(),
  jerseyNumber: z.coerce.number().int().optional().nullable(),
  role: z.string().default('Player'),
  isCaptain: z.boolean().default(false),
  isViceCaptain: z.boolean().default(false),
  isWicketkeeper: z.boolean().default(false),
  isLibero: z.boolean().default(false),
  lineupStatus: z.enum([
    'STARTING',
    'SUBSTITUTE',
    'ACTIVE',
    'REPLACED',
    'RETIRED_HURT',
    'RETIRED_OUT',
    'DISMISSED',
    'SENT_OFF',
    'DISQUALIFIED',
    'OUT_ON_MAT',
    'INELIGIBLE',
  ]).default('STARTING'),
  positionOrder: z.number().int().min(0).default(0),
}).superRefine((player, ctx) => {
  const looksNumeric = Boolean(player.usernameOrPhone && /^\+?\d+$/.test(player.usernameOrPhone.trim()));
  if (!player.userId && !player.athleteProfileId && looksNumeric && player.usernameOrPhone) {
    const check = validateIndianMobile(player.usernameOrPhone);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['usernameOrPhone'],
        message: check.error || 'Invited player mobile number must be an exact 10-digit mobile number',
      });
    }
  }
});

export const confirmLineupSchema = z.object({
  team1Lineup: z.array(lineupPlayerSchema).min(1),
  team2Lineup: z.array(lineupPlayerSchema).min(1),
  tossWinner: z.string().optional().nullable(),
  tossDecision: z.string().optional().nullable(),
});

export const matchCreateSchema = z.object({
  title: z.string().min(3, 'Match title is required'),
  sport: z.string().min(2, 'Sport is required'),
  format: z.string().default('T20'),
  competitionCategory: z.string().default('Open'),
  venue: z.string().min(2, 'Venue is required'),
  city: z.string().default('Chennai'),
  scheduledAt: z.string().min(1, 'Match date/time is required'),
  status: z.enum(['DRAFT', 'SETUP', 'SCHEDULED']).optional(),
  tournamentId: z.string().optional().nullable(),
  academyId: z.string().optional().nullable(),
  team1Id: z.string().optional().nullable(),
  team2Id: z.string().optional().nullable(),
  team1Name: z.string().min(2, 'Team 1 / Player 1 name is required'),
  team2Name: z.string().min(2, 'Team 2 / Player 2 name is required'),
  requireRegisteredTeams: z.boolean().optional(),
  ruleProfileType: z.enum(['OFFICIAL', 'COMPETITION', 'LOCAL', 'FRIENDLY']).default('OFFICIAL').optional(),
  tossWinner: z.string().optional().nullable(),
  tossDecision: z.string().optional().nullable(),
  rulesConfig: z.record(z.string(), z.any()).optional(),
});

export const teamRosterUpdateSchema = z.object({
  captainName: z.string().optional().nullable(),
  viceCaptainName: z.string().optional().nullable(),
  coachName: z.string().optional().nullable(),
  sportDetails: z.record(z.string(), z.any()).optional(),
  roster: z.array(
    z.object({
      playerName: z.string().min(2),
      role: z.string().default('Player'),
      jerseyNumber: z.coerce.number().int().optional().nullable(),
      athleteProfileId: z.string().optional().nullable(),
      userId: z.string().optional().nullable(),
      usernameOrPhone: z.string().optional().nullable(),
      isPhoneInvite: z.boolean().optional(),
      isActive: z.boolean().default(true).optional(),
      eligibilityStatus: z.enum(['ELIGIBLE', 'INJURED', 'SUSPENDED', 'INACTIVE']).default('ELIGIBLE').optional(),
    }).superRefine((member, ctx) => {
      const looksNumeric = Boolean(member.usernameOrPhone && /^\+?\d+$/.test(member.usernameOrPhone.trim()));
      if ((member.isPhoneInvite || (!member.userId && !member.athleteProfileId && looksNumeric)) && member.usernameOrPhone) {
        const check = validateIndianMobile(member.usernameOrPhone);
        if (!check.valid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['usernameOrPhone'],
            message: check.error || 'Invited phone number must be an exact 10-digit mobile number',
          });
        }
      }
    })
  ),
});

export const eventCorrectionSchema = z.object({
  originalEventId: z.string().min(1),
  reason: z.string().min(3, 'Correction reason is required'),
  replacementEvent: z.object({
    eventType: z.string().min(1),
    actorName: z.string().optional().nullable(),
    secondaryActorName: z.string().optional().nullable(),
    teamName: z.string().optional().nullable(),
    value: z.number().int().default(0),
    payload: z.record(z.string(), z.any()).default({}),
    commentary: z.string().min(1),
  }).optional(),
});

export const courseCreateSchema = z.object({
  title: z.string().min(3, 'Course title is required'),
  sport: z.string().min(2, 'Sport is required'),
  academyId: z.string().optional().nullable(),
  coachProfileId: z.string().optional().nullable(),
  level: z.enum(['Beginner', 'Intermediate', 'Elite', 'High Performance']).default('Beginner'),
  ageGroup: z.string().min(1).default('Open'),
  durationWeeks: z.number().int().min(1).max(104).default(4),
  sessionsCount: z.number().int().min(1).max(200).default(12),
  scheduleSummary: z.string().min(2).default('Mon, Wed, Fri • 5:00 PM'),
  feeInr: z.number().int().min(0).default(2500),
  maxSeats: z.number().int().min(1).max(500).default(20),
  curriculum: z.array(z.string().min(1)).default([]),
  description: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
});

export const courseProgressSchema = z.object({
  progressPct: z.number().int().min(0).max(100),
  status: z.enum(['ENROLLED', 'COMPLETED', 'WITHDRAWN']).optional(),
});

export type CourseCreateInput = z.infer<typeof courseCreateSchema>;
export type CourseProgressInput = z.infer<typeof courseProgressSchema>;

export const tournamentStageConfigSchema = z.object({
  stages: z.array(
    z.object({
      orderIndex: z.number().int().min(1).max(10),
      stageKey: z.enum(['LEAGUE', 'GROUP', 'ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL']),
      name: z.string().min(2).max(80),
      nameTa: z.string().max(120).optional().nullable(),
      matchLength: z.record(z.string(), z.any()),
      tieBreaker: z.string().min(2).max(60).default('DEFAULT'),
      committeeDirectEntry: z.boolean().default(false),
      reEntryAllowed: z.boolean().default(false),
    })
  ).min(1),
});

export const tournamentTeamAddSchema = z.object({
  teamId: z.string().optional().nullable(),
  nameEn: z.string().min(2, 'Team name is required').max(100),
  nameTa: z.string().max(140).optional().nullable(),
  logoUrl: assetUrl('Logo must be an http(s) link or uploaded image').optional().nullable(),
  locality: z.string().max(100).optional().nullable(),
  jerseyColor: z.string().max(40).optional().nullable(),
  captainName: z.string().max(100).optional().nullable(),
  captainPhone: z.string().max(20).optional().nullable(),
  seedNumber: z.coerce.number().int().min(1).max(256).optional().nullable(),
  groupName: z.string().max(40).optional().nullable(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL', 'WAIVED']).default('PENDING'),
  registrationStatus: z.enum(['CONFIRMED', 'WAITLIST', 'WITHDRAWN', 'DISQUALIFIED']).default('CONFIRMED'),
  isCommitteeTeam: z.boolean().default(false),
  squad: z.array(z.object({
    playerName: z.string().min(2).max(100),
    athleteProfileId: z.string().optional().nullable(),
    userId: z.string().optional().nullable(),
    role: z.string().max(60).default('Player'),
    jerseyNumber: z.coerce.number().int().min(0).max(999).optional().nullable(),
  })).default([]),
  overrideDuplicatePlayerReason: z.string().max(300).optional().nullable(),
});

export const tournamentTeamUpdateSchema = z.object({
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL', 'WAIVED']).optional(),
  registrationStatus: z.enum(['CONFIRMED', 'WAITLIST', 'WITHDRAWN', 'DISQUALIFIED']).optional(),
  seedNumber: z.coerce.number().int().min(1).max(256).optional().nullable(),
  groupName: z.string().max(40).optional().nullable(),
  disqualificationPolicy: z.enum(['RESULTS_STAND', 'RESULTS_VOID']).optional().nullable(),
  reason: z.string().max(300).optional().nullable(),
});

export const tournamentRuleSaveSchema = z.object({
  rules: z.array(
    z.object({
      id: z.string().optional(),
      source: z.enum(['CHECKLIST', 'CUSTOM', 'NOTICE']).default('CHECKLIST'),
      ruleKey: z.string().max(80).optional().nullable(),
      textEn: z.string().min(3, 'Rule text required').max(600),
      textTa: z.string().max(900).optional().nullable(),
      isApproved: z.boolean().default(true),
      noticeAttachmentUrl: assetUrl('Notice file must be an http(s) link or uploaded image/file').optional().nullable(),
      sortOrder: z.number().int().min(0).max(500).default(0),
    })
  ).min(1),
  changeNote: z.string().max(300).optional().nullable(),
});

export const tournamentScorerAssignSchema = z.object({
  userId: z.string().optional().nullable(),
  scorerName: z.string().min(2).max(100),
  invitedPhone: z.string().max(20).optional().nullable(),
  fixtureId: z.string().optional().nullable(),
});

export const adminTournamentModerationSchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'UPCOMING', 'ONGOING', 'LIVE', 'COMPLETED', 'CANCELLED', 'SUSPENDED']).optional(),
  isFeatured: z.boolean().optional(),
  featuredOrder: z.number().int().min(0).max(999).optional(),
  isHidden: z.boolean().optional(),
  suspendedReason: z.string().max(400).optional().nullable(),
});

export const tournamentFormatGenerateSchema = z.object({
  formatType: z.enum(['KNOCKOUT', 'LEAGUE', 'GROUP_PLUS_KNOCKOUT']).default('KNOCKOUT'),
  registrationMode: z.enum(['FIXED_TEAMS', 'OPEN_LIVE']).default('FIXED_TEAMS'),
  fixedTeamCount: z.coerce.number().int().min(2).max(128).optional().nullable(),
  drawMode: z.enum(['RANDOM', 'SEEDED', 'MANUAL']).default('RANDOM'),
  groupCount: z.coerce.number().int().min(2).max(8).optional().nullable(),
  topAdvancePerGroup: z.coerce.number().int().min(1).max(4).optional().nullable(),
  committeeDirectEntryStage: z.enum(['NONE', 'QUARTER_FINAL', 'SEMI_FINAL']).default('NONE'),
  committeeTeamName: z.string().max(100).optional().nullable(),
  committeeTournamentTeamId: z.string().optional().nullable(),
  reEntryEnabled: z.boolean().default(false),
  reEntryFeeInr: z.coerce.number().int().min(0).max(500000).optional().nullable(),
  reEntryMaxPerTeam: z.coerce.number().int().min(1).max(5).optional().nullable(),
  reEntryCutoffStage: z.enum(['ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL']).optional().nullable(),
  forceRegenerate: z.boolean().default(false),
  stages: z.array(
    z.object({
      orderIndex: z.number().int().min(1).max(10),
      stageKey: z.enum(['LEAGUE', 'GROUP', 'ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL']),
      name: z.string().min(2).max(80),
      nameTa: z.string().max(120).optional().nullable(),
      matchLength: z.record(z.string(), z.any()),
      tieBreaker: z.string().min(2).max(60).default('DEFAULT'),
      committeeDirectEntry: z.boolean().default(false),
      reEntryAllowed: z.boolean().default(false),
    })
  ).optional(),
  customTeams: z.array(z.string().min(1).max(100)).optional(),
});

export const shortenStageLengthSchema = z.object({
  stageId: z.string().optional().nullable(),
  stageKey: z.enum(['LEAGUE', 'GROUP', 'ELIMINATOR', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL']).optional().nullable(),
  matchLength: z.record(z.string(), z.any()),
  reason: z.string().min(4, 'Reason for shortening match length is required').max(300),
});

export const scheduleFixturesSchema = z.object({
  assignments: z.array(
    z.object({
      fixtureId: z.string(),
      scheduledDate: z.string().optional().nullable(),
      timeSlot: z.string().max(40).optional().nullable(),
      groundName: z.string().max(120).optional().nullable(),
      venueId: z.string().optional().nullable(),
    })
  ).optional(),
  autoSchedule: z.object({
    startDate: z.string().min(8),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
    matchDurationMin: z.coerce.number().int().min(10).max(480),
    gapMin: z.coerce.number().int().min(0).max(180).default(15),
    grounds: z.array(z.string().min(1).max(120)).min(1),
    fixtureIds: z.array(z.string()).optional(),
  }).optional(),
});

export const swapFixturesSchema = z.object({
  sourceFixtureId: z.string(),
  sourceSlot: z.enum(['home', 'away']),
  targetFixtureId: z.string(),
  targetSlot: z.enum(['home', 'away']),
});

export const reEntryApproveSchema = z.object({
  tournamentTeamId: z.string(),
  targetFixtureId: z.string().optional().nullable(),
  targetSlot: z.enum(['home', 'away']).optional().nullable(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL', 'WAIVED']).default('PAID'),
  note: z.string().max(300).optional().nullable(),
});

export const noticeExtractSchema = z.object({
  noticeText: z.string().min(5, 'Paste notice text to extract rules').max(12000),
  noticeAttachmentUrl: assetUrl('Notice file must be an http(s) link or uploaded image/file').optional().nullable(),
  replacePendingDrafts: z.boolean().default(true),
});

export const tournamentTeamSquadUpdateSchema = z.object({
  squad: z.array(
    z.object({
      playerName: z.string().min(2).max(100),
      athleteProfileId: z.string().optional().nullable(),
      userId: z.string().optional().nullable(),
      role: z.string().max(60).default('Player'),
      jerseyNumber: z.coerce.number().int().min(0).max(999).optional().nullable(),
      isReplaced: z.boolean().optional(),
      replacedByName: z.string().max(100).optional().nullable(),
    })
  ),
  reason: z.string().max(300).optional().nullable(),
  overrideDuplicatePlayerReason: z.string().max(300).optional().nullable(),
});

export const updateEventCommentarySchema = z.object({
  commentary: z.string().min(2).max(500),
  commentaryTa: z.string().max(700).optional().nullable(),
  manualNote: z.string().max(300).optional().nullable(),
});

export const fixtureMvpSchema = z.object({
  mvpPlayerName: z.string().min(2).max(100),
  mvpAthleteProfileId: z.string().optional().nullable(),
  reason: z.string().max(300).optional().nullable(),
  isOverride: z.boolean().default(false),
});

export const tournamentMediaCreateSchema = z.object({
  kind: z.enum(['GALLERY', 'POSTER', 'NOTICE']).default('GALLERY'),
  title: z.string().max(120).optional().nullable(),
  url: assetUrl('Valid image URL or uploaded photo data URL is required'),
  fixtureId: z.string().optional().nullable(),
});

export const tournamentMediaModerateSchema = z.object({
  moderationStatus: z.enum(['APPROVED', 'PENDING', 'HIDDEN']),
});

export const tournamentCompleteSchema = z.object({
  championTeamName: z.string().min(2).max(120),
  championTeamNameTa: z.string().max(160).optional().nullable(),
  runnerUpTeamName: z.string().max(120).optional().nullable(),
  finalMvpName: z.string().max(100).optional().nullable(),
  playerOfTournament: z.string().max(100).optional().nullable(),
  finalFixtureId: z.string().optional().nullable(),
  awards: z
    .array(
      z.object({
        label: z.string().min(2).max(80),
        winnerName: z.string().min(1).max(100),
        prize: z.string().max(80).optional().nullable(),
      })
    )
    .default([]),
  wishesEn: z.string().max(500).optional().nullable(),
  wishesTa: z.string().max(700).optional().nullable(),
  checklist: z
    .object({
      finalResultConfirmed: z.boolean(),
      awardsConfirmed: z.boolean(),
      photosUploaded: z.boolean(),
      thankYouPrepared: z.boolean(),
    })
    .optional(),
});







