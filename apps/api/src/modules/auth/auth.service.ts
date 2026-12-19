import bcrypt from 'bcryptjs';
import { prisma } from '../../utils/prisma.js';
import { signToken } from '../../utils/jwt.js';
import { config } from '../../config/index.js';
import { RegisterInput, LoginInput } from '@sports-ghuru/shared';

/** Roles a self-service registration may ever produce. Defence-in-depth: the
 * zod schema already restricts this, but the service never trusts the client. */
const SELF_REGISTER_ROLES = new Set([
  'PARENT',
  'ATHLETE',
  'ACADEMY_OWNER',
  'COACH',
  'TOURNAMENT_ORGANISER',
]);

// Per-account brute-force lockout. Deliberately in-memory: it complements the
// HTTP rate limiter and is reset by a deploy. A distributed deployment would
// move this to Redis, which is a deployment concern rather than app logic.
// The threshold matches AUTH_RATE_LIMIT_MAX (10 / 15 min) so the two layers
// line up and a mistyped password does not lock a user out prematurely.
const MAX_FAILED_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCK_DURATION_MS = 15 * 60 * 1000;

type AttemptState = { count: number; firstAt: number; lockedUntil?: number };
const attempts = new Map<string, AttemptState>();

function attemptKey(email: string) {
  return email.trim().toLowerCase();
}

function assertNotLocked(key: string) {
  const state = attempts.get(key);
  if (!state) return;
  if (state.lockedUntil && state.lockedUntil > Date.now()) {
    const error: any = new Error(
      'Too many failed sign-in attempts for this account. Please try again later or reset your password.'
    );
    error.statusCode = 429;
    error.code = 'ACCOUNT_TEMPORARILY_LOCKED';
    throw error;
  }
  if (state.lockedUntil && state.lockedUntil <= Date.now()) {
    attempts.delete(key);
  } else if (Date.now() - state.firstAt > ATTEMPT_WINDOW_MS) {
    attempts.delete(key);
  }
}

function recordFailure(key: string) {
  const now = Date.now();
  const state = attempts.get(key);
  if (!state || now - state.firstAt > ATTEMPT_WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: now });
    return;
  }
  state.count += 1;
  if (state.count >= MAX_FAILED_ATTEMPTS) {
    state.lockedUntil = now + LOCK_DURATION_MS;
  }
}

function clearFailures(key: string) {
  attempts.delete(key);
}

/**
 * A pre-computed hash used to keep failed-login timing constant when the email
 * does not exist. Without it, response time reveals whether an account exists.
 */
const DUMMY_HASH = bcrypt.hashSync('sports-ghuru-timing-equalizer', config.bcryptRounds);

export class AuthService {
  async register(input: RegisterInput) {
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
      select: { email: true },
    });

    if (existing) {
      // Deliberately generic: distinguishing "email taken" from "phone taken"
      // lets an attacker enumerate which accounts exist.
      const error: any = new Error('An account with these details already exists. Try signing in instead.');
      error.statusCode = 409;
      error.code = 'USER_EXISTS';
      throw error;
    }

    const role = SELF_REGISTER_ROLES.has(input.role) ? input.role : 'PARENT';

    const passwordHash = await bcrypt.hash(input.password, config.bcryptRounds);

    const user = await prisma.user.create({
      data: {
        fullName: input.fullName.trim(),
        email,
        phone,
        passwordHash,
        role,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    if (user.phone) {
      await prisma.teamMember.updateMany({
        where: { usernameOrPhone: user.phone, userId: null },
        data: { userId: user.id },
      });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    return { user, token };
  }

  async login(input: LoginInput) {
    const email = input.email.trim().toLowerCase();
    const key = attemptKey(email);
    assertNotLocked(key);

    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Always perform a bcrypt comparison, even for unknown accounts, so the
    // response time does not disclose whether the email is registered.
    const hashToCheck = user?.passwordHash || DUMMY_HASH;
    const isMatch = await bcrypt.compare(input.password, hashToCheck);

    if (!user || !isMatch) {
      recordFailure(key);
      const error: any = new Error('Invalid email or password');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    if (user.status !== 'ACTIVE') {
      const error: any = new Error(
        user.status === 'SUSPENDED'
          ? 'Your account has been suspended. Please contact support.'
          : 'Your account is not active yet. Please contact support.'
      );
      error.statusCode = 403;
      error.code = user.status === 'SUSPENDED' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_INACTIVE';
      throw error;
    }

    clearFailures(key);

    const token = signToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    // Check if user owns an academy
    let academyId: string | undefined;
    if (user.role === 'ACADEMY_OWNER') {
      const academy = await prisma.academy.findFirst({
        where: { ownerId: user.id },
        select: { id: true },
      });
      if (academy) academyId = academy.id;
    }

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
        academyId,
      },
      token,
    };
  }

  async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        academies: {
          select: {
            id: true,
            name: true,
            slug: true,
            verificationStatus: true,
          },
        },
      },
    });

    return user;
  }
}
