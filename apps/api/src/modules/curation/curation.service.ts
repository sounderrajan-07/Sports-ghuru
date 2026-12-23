import { prisma } from '../../utils/prisma.js';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';
import { getPublicSettingsPayload } from '../settings/settings.service.js';

export const DEFAULT_HOMEPAGE_SECTIONS = [
  { sectionKey: 'HERO_MATCHES', title: 'Live Scores & Match Hub', orderIndex: 0, isEnabled: true },
  { sectionKey: 'NEWS_DESK', title: 'Top Stories & Breaking News', orderIndex: 1, isEnabled: true },
  { sectionKey: 'SPORTS_GRID', title: 'Explore Supported Sports', orderIndex: 2, isEnabled: true },
  { sectionKey: 'ACADEMIES', title: 'Verified Academies & Trials', orderIndex: 3, isEnabled: true },
  { sectionKey: 'GIRLS_SPOTLIGHT', title: 'Women & Girls Sports Spotlight', orderIndex: 4, isEnabled: true },
  { sectionKey: 'CRICKET_NEWS', title: 'Chennai Cricket Desk', orderIndex: 5, isEnabled: true },
  { sectionKey: 'FEATURED_TOURNAMENTS', title: 'Featured Tournaments', orderIndex: 6, isEnabled: true },
  { sectionKey: 'TRENDING_ATHLETES', title: 'Trending Verified Athletes', orderIndex: 7, isEnabled: true },
];

const DEFAULT_ARTICLE_CATEGORIES = [
  { label: 'Match Report', value: 'MATCH_REPORT' },
  { label: 'Tournament News', value: 'TOURNAMENT' },
  { label: 'Academy Spotlight', value: 'ACADEMY' },
  { label: 'Athlete Story', value: 'ATHLETE' },
  { label: 'Coaching Tips', value: 'COACHING' },
  { label: 'Announcements', value: 'BREAKING' },
  { label: 'Women & Girls', value: 'WOMEN_GIRLS' },
  { label: 'School & College', value: 'GRASSROOTS' },
  { label: 'General', value: 'GENERAL' },
];

const DEFAULT_AGE_GROUPS = ['U-10', 'U-12', 'U-14', 'U-16', 'U-17', 'U-19', 'U-21', 'Open', 'Masters'];

export async function ensureCurationDefaults() {
  const secCount = await prisma.homepageSectionConfig.count();
  if (secCount === 0) {
    await prisma.homepageSectionConfig.createMany({
      data: DEFAULT_HOMEPAGE_SECTIONS,
      skipDuplicates: true,
    });
  }

  const mdCount = await prisma.masterDataItem.count();
  if (mdCount === 0) {
    const items: Array<{ category: string; label: string; value: string; orderIndex: number; isActive: boolean }> = [];
    DEFAULT_SPORTS.forEach((sp: any, i: number) => {
      const name = typeof sp === 'string' ? sp : sp.name;
      items.push({ category: 'SPORT', label: name, value: name, orderIndex: i, isActive: true });
    });
    DEFAULT_ARTICLE_CATEGORIES.forEach((c, i) => {
      items.push({ category: 'ARTICLE_CATEGORY', label: c.label, value: c.value, orderIndex: i, isActive: true });
    });
    CHENNAI_LOCALITIES.forEach((loc, i) => {
      items.push({ category: 'CHENNAI_AREA', label: loc, value: loc, orderIndex: i, isActive: true });
    });
    DEFAULT_AGE_GROUPS.forEach((ag, i) => {
      items.push({ category: 'AGE_GROUP', label: ag, value: ag, orderIndex: i, isActive: true });
    });
    await prisma.masterDataItem.createMany({ data: items, skipDuplicates: true });
  }
}

export async function getPublicCurationPayload() {
  await ensureCurationDefaults();
  const now = new Date();

  const [sections, banners, tickerRow, featuredTournaments, featuredArticles, featuredAcademies, featuredAthletes, masterItems] =
    await Promise.all([
      prisma.homepageSectionConfig.findMany({ orderBy: { orderIndex: 'asc' } }),
      prisma.homepageBanner.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.homepageCurationSetting.findUnique({ where: { key: 'LIVE_TICKER' } }),
      prisma.tournament.findMany({
        where: { isHidden: false, status: { not: 'SUSPENDED' } },
        orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { createdAt: 'desc' }],
        take: 8,
        select: {
          id: true,
          title: true,
          slug: true,
          sport: true,
          venue: true,
          city: true,
          startDate: true,
          status: true,
          isFeatured: true,
          featuredOrder: true,
          logoUrl: true,
        },
      }),
      prisma.newsArticle.findMany({
        where: { status: 'PUBLISHED', isFeatured: true },
        orderBy: [{ featuredOrder: 'asc' }, { publishedAt: 'desc' }],
        take: 6,
      }),
      prisma.academy.findMany({
        where: { verificationStatus: 'APPROVED' },
        orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { rating: 'desc' }],
        take: 8,
        include: { locations: true },
      }),
      prisma.athleteProfile.findMany({
        where: { isPublic: true },
        orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { isVerified: 'desc' }, { createdAt: 'desc' }],
        take: 6,
      }),
      prisma.masterDataItem.findMany({
        where: { isActive: true },
        orderBy: [{ orderIndex: 'asc' }, { label: 'asc' }],
      }),
    ]);

  let ticker = { enabled: true, maxItems: 8, speedSec: 28 };
  if (tickerRow?.valueJson) {
    try {
      ticker = { ...ticker, ...JSON.parse(tickerRow.valueJson) };
    } catch {}
  }

  return {
    sections,
    banners,
    ticker,
    featured: {
      tournaments: featuredTournaments,
      articles: featuredArticles,
      academies: featuredAcademies.map((ac) => ({
        ...ac,
        sports: (() => { try { return JSON.parse(ac.sportsJson || '[]'); } catch { return []; } })(),
      })),
      athletes: featuredAthletes,
    },
    masterData: {
      sports: masterItems.filter((m) => m.category === 'SPORT'),
      articleCategories: masterItems.filter((m) => m.category === 'ARTICLE_CATEGORY'),
      chennaiAreas: masterItems.filter((m) => m.category === 'CHENNAI_AREA'),
      ageGroups: masterItems.filter((m) => m.category === 'AGE_GROUP'),
    },
    settings: await getPublicSettingsPayload(),
  };
}
