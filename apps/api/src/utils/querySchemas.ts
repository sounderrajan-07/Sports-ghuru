import { z } from 'zod';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

const sportEnum = z.enum(SCORING_SPORTS as unknown as [string, ...string[]]);

// Free-text filter values are length-bounded and pattern-checked so they cannot
// be used to force expensive, unbounded scans (e.g. a 10k-char region string).
const filterText = (max: number) => z.string().trim().max(max).optional();

export const detailedLeaderboardQuerySchema = z.object({
  sport: sportEnum.optional(),
  category: z
    .enum([
      'batting',
      'bowling',
      'fielding',
      'milestones',
      'allround',
      'raid',
      'defence',
      'attack',
      'blocks',
      'serve',
      'digging',
      'assists',
      'saves',
      'rebounds',
      'defensive',
      'scoring',
      'aces',
      'winners',
      'points',
    ])
    .optional(),
  format: filterText(40),
  ballType: filterText(40),
  region: filterText(80),
  locality: filterText(80),
  season: z
    .string()
    .regex(/^\d{4}$/, 'Season must be a 4-digit year')
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const teamLeaderboardQuerySchema = z.object({
  sport: z.string().max(40).optional(),
  format: filterText(40),
  ballType: filterText(40),
  region: filterText(80),
  season: z
    .string()
    .regex(/^\d{4}$/, 'Season must be a 4-digit year')
    .optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  search: z.string().trim().max(120).optional(),
});
