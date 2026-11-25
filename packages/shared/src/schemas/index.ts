import { z } from 'zod';
import { USER_ROLES, ACADEMY_STATUS, TRIAL_STATUS, SUBSCRIPTION_TIERS } from '../constants/index.js';

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(10, 'Please enter a valid 10-digit mobile number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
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
  website: z.string().url().optional().or(z.literal('')),
  sports: z.array(z.string()).min(1, 'Select at least one sport'),
  ageGroups: z.array(z.string()).min(1, 'Specify at least one age category'),
  monthlyFeeMin: z.number().nonnegative().optional(),
  monthlyFeeMax: z.number().nonnegative().optional(),
  hasFreeTrial: z.boolean().default(true),
  facilities: z.array(z.string()).optional(),
  locations: z.array(academyLocationSchema).min(1, 'Provide at least one location'),
  logoUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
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

export type SubscriptionCheckoutInput = z.infer<typeof subscriptionCheckoutSchema>;

export const tournamentCreateSchema = z.object({
  title: z.string().min(3, 'Tournament title required'),
  sport: z.string().min(2, 'Sport required'),
  description: z.string().min(20, 'Description required'),
  venue: z.string().min(3, 'Venue required'),
  city: z.string().default('Chennai'),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
  registrationDeadline: z.string().min(1, 'Deadline required'),
  entryFeeInr: z.number().nonnegative().default(0),
  categories: z.array(z.string()).min(1, 'At least one category required'),
  maxParticipants: z.number().int().positive().default(32),
  rules: z.string().optional(),
});

export type TournamentCreateInput = z.infer<typeof tournamentCreateSchema>;

export const athleteProfileSchema = z.object({
  displayName: z.string().min(2, 'Display name is required'),
  photoUrl: z.string().optional(),
  ageCategory: z.string().min(2, 'Age category is required'),
  gender: z.enum(['Male', 'Female', 'Other']).default('Male'),
  city: z.string().default('Chennai'),
  locality: z.string().optional(),
  bio: z.string().optional(),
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
  academyId: z.string().optional().nullable(),
  captainName: z.string().optional(),
  roster: z.array(z.object({
    playerName: z.string().min(2),
    role: z.string().default('Player'),
    jerseyNumber: z.number().int().optional(),
    athleteProfileId: z.string().optional(),
  })).default([]),
});

export const matchCreateSchema = z.object({
  title: z.string().min(3, 'Match title is required'),
  sport: z.string().min(2, 'Sport is required'),
  format: z.string().default('T20'),
  competitionCategory: z.string().default('Open'),
  venue: z.string().min(2, 'Venue is required'),
  city: z.string().default('Chennai'),
  scheduledAt: z.string().min(1, 'Match date/time is required'),
  tournamentId: z.string().optional().nullable(),
  academyId: z.string().optional().nullable(),
  team1Id: z.string().optional().nullable(),
  team2Id: z.string().optional().nullable(),
  team1Name: z.string().min(2, 'Team 1 / Player 1 name is required'),
  team2Name: z.string().min(2, 'Team 2 / Player 2 name is required'),
  rulesConfig: z.record(z.any()).optional(),
});

