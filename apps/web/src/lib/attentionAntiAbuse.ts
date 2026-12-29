/**
 * Phase 8 — Top 10 Attention Animations Anti-Abuse, Consent & Reward Proposal Rules.
 * Pure deterministic guards shared across client UX checks and API verification.
 * NOTE: REWARD_ECONOMY_PROPOSAL values are a PROPOSAL pending owner approval before launch.
 */

export const REWARD_ECONOMY_PROPOSAL = {
  status: 'PROPOSAL_PENDING_OWNER_APPROVAL' as const,
  enabledInProductionByDefault: false,
  realMoneyPurchaseAllowed: false,
  cashOutAllowed: false,
  dailyFreeSpins: 1,
  dailyFreeScratches: 1,
  dailyXpCap: 100,
  spinOddsTable: [
    { rewardKey: 'XP_10', label: '+10 XP', probability: 0.45, xp: 10 },
    { rewardKey: 'XP_25', label: '+25 XP', probability: 0.28, xp: 25 },
    { rewardKey: 'XP_50', label: '+50 XP', probability: 0.14, xp: 50 },
    { rewardKey: 'BADGE_SPARK', label: 'Fan Spark Badge', probability: 0.09, xp: 20 },
    { rewardKey: 'AVATAR_FRAME_GOLD', label: 'Gold Ring Frame', probability: 0.04, xp: 30 },
  ],
} as const;

export function getSpinOddsTotal(): number {
  return Number(
    REWARD_ECONOMY_PROPOSAL.spinOddsTable
      .reduce((s, r) => s + r.probability, 0)
      .toFixed(6)
  );
}

/** Idempotent daily claim guard with admin pause kill-switch. */
export class RewardClaimGuard {
  private claimedKeys = new Set<string>();
  private dailyXp = new Map<string, number>();

  claim(params: {
    userId: string;
    feature: 'SPIN' | 'SCRATCH';
    dateKey: string; // YYYY-MM-DD
    xpAward: number;
    rewardsPaused?: boolean;
  }): { allowed: boolean; reason?: 'PAUSED' | 'ALREADY_CLAIMED' | 'DAILY_XP_CAP'; grantedXp: number; idempotencyKey: string } {
    const idempotencyKey = `${params.userId}:${params.feature}:${params.dateKey}`;
    if (params.rewardsPaused) {
      return { allowed: false, reason: 'PAUSED', grantedXp: 0, idempotencyKey };
    }
    if (this.claimedKeys.has(idempotencyKey)) {
      return { allowed: false, reason: 'ALREADY_CLAIMED', grantedXp: 0, idempotencyKey };
    }
    const dayUserKey = `${params.userId}:${params.dateKey}`;
    const used = this.dailyXp.get(dayUserKey) || 0;
    if (used >= REWARD_ECONOMY_PROPOSAL.dailyXpCap) {
      return { allowed: false, reason: 'DAILY_XP_CAP', grantedXp: 0, idempotencyKey };
    }
    const grantedXp = Math.max(0, Math.min(params.xpAward, REWARD_ECONOMY_PROPOSAL.dailyXpCap - used));
    this.claimedKeys.add(idempotencyKey);
    this.dailyXp.set(dayUserKey, used + grantedXp);
    return { allowed: true, grantedXp, idempotencyKey };
  }
}

/** Birthday consent & minor privacy guard: NEVER exposes DOB or minor age on posters. */
export function canTriggerBirthdayWish(params: {
  hasDobOnFile: boolean;
  hasConsent: boolean;
  isMinor: boolean;
  hasGuardianConsent: boolean;
  profileVisibility: 'public' | 'followers' | 'private';
}): { allowed: boolean; reason?: string; exposeDob: false; exposeAge: false } {
  if (params.profileVisibility === 'private') {
    return { allowed: false, reason: 'Profile is private', exposeDob: false, exposeAge: false };
  }
  if (!params.hasDobOnFile) {
    return { allowed: false, reason: 'Date of birth not on file', exposeDob: false, exposeAge: false };
  }
  if (!params.hasConsent) {
    return { allowed: false, reason: 'Athlete consent required', exposeDob: false, exposeAge: false };
  }
  if (params.isMinor && !params.hasGuardianConsent) {
    return { allowed: false, reason: 'Guardian consent required for minors', exposeDob: false, exposeAge: false };
  }
  return { allowed: true, exposeDob: false, exposeAge: false };
}

/** Walkout entrance cap: max 1 walkout per visitor/profile/day; respects blocks & privacy. */
export class WalkoutCapTracker {
  private seen = new Set<string>();

  canPlay(params: {
    visitorId: string;
    profileId: string;
    dateKey: string;
    isBlocked?: boolean;
    isPrivate?: boolean;
  }): boolean {
    if (params.isBlocked || params.isPrivate) return false;
    const key = `${params.visitorId}:${params.profileId}:${params.dateKey}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    return true;
  }
}

/** Fan Cam tap-mash limiter (max 6 taps/sec per user; prevents solo scripting eruption). */
export class FanCamLimiter {
  private tapsByUser = new Map<string, number[]>();
  private maxPerSec = 6;
  private crowdMeter = 0;

  tap(userId: string, nowMs: number, boostPerTap = 2): { accepted: boolean; crowdMeter: number; erupted: boolean } {
    const windowStart = nowMs - 1000;
    const recent = (this.tapsByUser.get(userId) || []).filter((t) => t > windowStart);
    if (recent.length >= this.maxPerSec) {
      this.tapsByUser.set(userId, recent);
      return { accepted: false, crowdMeter: this.crowdMeter, erupted: this.crowdMeter >= 100 };
    }
    recent.push(nowMs);
    this.tapsByUser.set(userId, recent);
    this.crowdMeter = Math.min(100, this.crowdMeter + boostPerTap);
    return { accepted: true, crowdMeter: this.crowdMeter, erupted: this.crowdMeter >= 100 };
  }

  decay(amount = 4) {
    this.crowdMeter = Math.max(0, this.crowdMeter - Math.max(0, amount));
  }
}

/** Single-vote & ball-release lock guard for Last Ball Thriller polls & Derby Day votes. */
export class SingleVoteGuard {
  private votes = new Map<string, string>(); // pollId:userId -> choice

  castVote(params: {
    pollId: string;
    userId: string;
    choice: string;
    nowMs: number;
    lockAtMs?: number;
  }): { accepted: boolean; reason?: 'LOCKED' | 'ALREADY_VOTED' } {
    if (params.lockAtMs !== undefined && params.nowMs >= params.lockAtMs) {
      return { accepted: false, reason: 'LOCKED' };
    }
    const key = `${params.pollId}:${params.userId}`;
    if (this.votes.has(key)) {
      return { accepted: false, reason: 'ALREADY_VOTED' };
    }
    this.votes.set(key, params.choice);
    return { accepted: true };
  }

  getTallies(pollId: string): { total: number; counts: Record<string, number> } {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const [k, choice] of this.votes.entries()) {
      if (!k.startsWith(`${pollId}:`)) continue;
      counts[choice] = (counts[choice] || 0) + 1;
      total += 1;
    }
    return { total, counts };
  }
}

/** Local league auction guard: strictly POINTS/BUDGET_UNITS only — no real money or gambling. */
export function validateAuctionUnit(params: {
  unitType: string;
  involvesRealMoney?: boolean;
  bidUnits: number;
}): { valid: boolean; reason?: string } {
  if (params.involvesRealMoney) {
    return { valid: false, reason: 'Real-money bidding and payments are forbidden in league auctions.' };
  }
  const u = String(params.unitType || '').toUpperCase();
  if (u !== 'POINTS' && u !== 'BUDGET_UNITS') {
    return { valid: false, reason: 'Auctions must use POINTS or BUDGET_UNITS only.' };
  }
  if (!Number.isFinite(params.bidUnits) || params.bidUnits <= 0) {
    return { valid: false, reason: 'Bid units must be greater than zero.' };
  }
  return { valid: true };
}
