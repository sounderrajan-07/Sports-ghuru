import { UserRole, AcademyStatus, TrialStatus, SubscriptionTier } from '../constants/index.js';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    pages?: number;
  };
}

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  status: string;
  createdAt: string;
}

export interface AcademyLocationDto {
  id: string;
  branchName: string;
  addressLine1: string;
  locality: string;
  city: string;
  pinCode: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface AcademyDto {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  primaryPhone: string;
  primaryEmail: string;
  website?: string | null;
  sports: string[];
  ageGroups: string[];
  facilities: string[];
  monthlyFeeMin?: number | null;
  monthlyFeeMax?: number | null;
  hasFreeTrial: boolean;
  verificationStatus: AcademyStatus;
  rejectionReason?: string | null;
  isFeatured: boolean;
  rating: number;
  reviewCount: number;
  locations: AcademyLocationDto[];
  createdAt: string;
  updatedAt: string;
}

export interface TrialRequestDto {
  id: string;
  academyId: string;
  academyName?: string;
  userId?: string | null;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  participantName: string;
  participantAge: number;
  sport: string;
  preferredDate: string;
  preferredTimeSlot: string;
  status: TrialStatus;
  message?: string | null;
  internalNotes?: string | null;
  confirmedDate?: string | null;
  confirmedTimeSlot?: string | null;
  cancellationReason?: string | null;
  enrolmentOutcome?: string | null;
  enrolledBatch?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlanDto {
  id: string;
  tier: SubscriptionTier;
  name: string;
  priceInr: number;
  billingInterval: string;
  description: string;
  features: string[];
  maxLocations: number;
  maxCoaches: number;
  hasPriorityListing: boolean;
  isActive: boolean;
}

export interface TournamentDto {
  id: string;
  title: string;
  slug: string;
  sport: string;
  description: string;
  venue: string;
  city: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  entryFeeInr: number;
  categories: string[];
  maxParticipants: number;
  registeredCount: number;
  rules?: string | null;
  status: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface CricketBattingEntry {
  playerName: string;
  athleteId?: string | null;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText?: string;
}

export interface CricketBowlingEntry {
  playerName: string;
  athleteId?: string | null;
  overs: string;
  balls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface CricketInningsState {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  oversDisplay: string;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  striker: string;
  nonStriker: string;
  currentBowler: string;
  battingCard: CricketBattingEntry[];
  bowlingCard: CricketBowlingEntry[];
  fallOfWickets: Array<{ wicketNo: number; score: number; over: string; batter: string }>;
  target?: number | null;
  isCompleted: boolean;
}

