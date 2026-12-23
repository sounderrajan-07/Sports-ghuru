import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { Badge } from '../../components/common/Badge.js';
import { TrialRequestModal } from '../trials/TrialRequestModal.js';
import {
  Trophy,
  Newspaper,
  Radio,
  Flame,
  Calendar,
  Clock,
  Eye,
  ChevronRight,
  TrendingUp,
  MapPin,
  Search,
  ShieldCheck,
  Award,
  Sparkles,
  ArrowRight,
  Activity,
  Play,
  Users,
  Star,
  CheckCircle2,
  UserCheck,
  Building2,
  Compass,
} from 'lucide-react';
import { SportSelectorGrid } from '../../components/ui/SportSelectorGrid.js';
import { AthleteCard } from '../../components/ui/AthleteCard.js';
import { NewsCard } from '../../components/ui/NewsCard.js';
import { AcademyCard } from '../../components/ui/AcademyCard.js';
import { MatchCard } from '../../components/ui/MatchCard.js';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS, SCORING_SPORTS } from '@sports-ghuru/shared';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { preferredLocality, preferredSports, language, followedItems } = usePreferences();

  // News & Sports Data
  const [news, setNews] = useState<any[]>([]);
  const [breakingNews, setBreakingNews] = useState<any[]>([]);
  const [trendingNews, setTrendingNews] = useState<any[]>([]);
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [sportsEvents, setSportsEvents] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [trendingAthletes, setTrendingAthletes] = useState<any[]>([]);
  const [matchPreviewTab, setMatchPreviewTab] = useState<'LIVE' | 'UPCOMING' | 'COMPLETED'>('LIVE');

  // Academies & User Ecosystem Data
  const [academies, setAcademies] = useState<any[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>('ALL');
  const [selectedLocality, setSelectedLocality] = useState<string>('');
  const [academySearch, setAcademySearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [curation, setCuration] = useState<any | null>(null);

  // Trial Modal State
  const [trialAcademy, setTrialAcademy] = useState<any | null>(null);

  // Cached queries (shared with LiveScoreTicker / Score Centre): revisiting
  // Home no longer refetches everything, and identical endpoints are deduped.
  const homeQueries = useQuery({
    queryKey: ['home-feed'],
    staleTime: 60_000,
    queryFn: async () => {
      const [newsRes, breakingRes, trendRes, scoresRes, eventsRes, acRes, trnRes, athRes, curRes] =
        await Promise.allSettled([
          api.get('/news?limit=10'),
          api.get('/news/breaking'),
          api.get('/news/trending'),
          api.get('/scores/live'),
          api.get('/events'),
          api.get('/academies?limit=8'),
          api.get('/tournaments?limit=4'),
          api.get('/athletes?limit=4'),
          api.get('/curation'),
        ]);
      const val = (r: PromiseSettledResult<any>) =>
        r.status === 'fulfilled' && r.value.data.success ? r.value.data.data || [] : [];
      const curData = curRes.status === 'fulfilled' && curRes.value.data?.success ? curRes.value.data.data : null;
      return {
        news: val(newsRes),
        breaking: val(breakingRes),
        trending: val(trendRes),
        scores: val(scoresRes),
        events: val(eventsRes),
        academies: val(acRes),
        tournaments: val(trnRes).slice(0, 4),
        athletes: val(athRes).slice(0, 4),
        curation: curData,
      };
    },
  });

  useEffect(() => {
    const d = homeQueries.data;
    if (!d) return;
    const cur = d.curation;
    setCuration(cur);

    // Merge curated featured picks first (one source of truth)
    const featuredArticles: any[] = cur?.featured?.articles || [];
    const seenNewsIds = new Set(featuredArticles.map((a: any) => a.id));
    setNews([...featuredArticles, ...(d.news || []).filter((n: any) => !seenNewsIds.has(n.id))]);

    setBreakingNews(d.breaking);
    setTrendingNews(d.trending);
    setLiveMatches(
      // SG-UI-04: never render the same fixture twice on the homepage.
      Array.from(
        new Map(
          (d.scores || []).map((m: any) => [
            m.id || `${m.sport}|${m.team1Name}|${m.team2Name}|${String(m.matchTime || m.scheduledAt || '').slice(0, 10)}`,
            m,
          ])
        ).values()
      )
    );
    setSportsEvents(d.events);
    setAcademies(cur?.featured?.academies?.length ? cur.featured.academies : d.academies);
    setTournaments(cur?.featured?.tournaments?.length ? cur.featured.tournaments.slice(0, 4) : d.tournaments);
    setTrendingAthletes(cur?.featured?.athletes?.length ? cur.featured.athletes.slice(0, 4) : d.athletes);
    setLoading(false);
  }, [homeQueries.data]);

  const handleFilterAcademies = async (sport: string, locality: string) => {
    setSelectedSport(sport);
    setSelectedLocality(locality);
    try {
      const params = new URLSearchParams();
      if (sport !== 'ALL') params.append('sport', sport);
      if (locality) params.append('locality', locality);
      params.append('limit', '8');

      const res = await api.get(`/academies?${params.toString()}`);
      if (res.data.success) {
        setAcademies(res.data.data || []);
      }
    } catch (err) {
      console.error('Filter academies error', err);
    }
  };

  const leadStory = news.length > 0 ? news[0] : null;
  const secondaryStories = news.length > 1 ? news.slice(1, 4) : [];
  const cricketStories = news.filter((n) => n.sport === 'Cricket').slice(0, 3);
  const footballStories = news.filter((n) => n.sport === 'Football').slice(0, 3);
  const girlsStories = news.filter((n) =>
    n.title?.toLowerCase().includes('girl') ||
    n.title?.toLowerCase().includes('women') ||
    n.title?.toLowerCase().includes('wpl') ||
    n.title?.toLowerCase().includes('vaishali') ||
    n.title?.toLowerCase().includes('silambam') ||
    n.summary?.toLowerCase().includes('women') ||
    n.summary?.toLowerCase().includes('girl')
  ).slice(0, 4);
  const girlsEvents = sportsEvents.filter((ev) =>
    ev.title?.toLowerCase().includes('girl') ||
    ev.title?.toLowerCase().includes('women') ||
    ev.eligibility?.toLowerCase().includes('girl') ||
    ev.eligibility?.toLowerCase().includes('women')
  ).slice(0, 3);

  const sportMatchCounts = SCORING_SPORTS.reduce<Record<string, { live: number; upcoming: number }>>((acc, sp) => {
    const forSport = liveMatches.filter((m) => m.sport === sp);
    acc[sp] = {
      live: forSport.filter((m) => m.status === 'LIVE').length,
      upcoming: forSport.filter((m) => ['SCHEDULED', 'UPCOMING', 'READY', 'SETUP'].includes(m.status)).length,
    };
    return acc;
  }, {});

  const filteredHomeMatches = liveMatches.filter((m) => {
    const st = String(m.status || '').toUpperCase();
    if (matchPreviewTab === 'LIVE') return st === 'LIVE';
    if (matchPreviewTab === 'UPCOMING') return ['SCHEDULED', 'UPCOMING', 'READY', 'SETUP'].includes(st);
    return st === 'COMPLETED' || st === 'VERIFIED';
  });

  // Show only the selected tab's matches; empty tabs get a designed empty
  // state below instead of silently showing other tabs' matches (SG-UI-32).
  const shownMatches = filteredHomeMatches.slice(0, 3);

  const sectionList: Array<{ sectionKey: string; isEnabled: boolean; orderIndex: number }> = curation?.sections || [];
  const isSectionEnabled = (key: string) => {
    const found = sectionList.find((s) => s.sectionKey === key);
    return found ? found.isEnabled : true;
  };
  const getSectionOrder = (key: string, fallback: number) => {
    const found = sectionList.find((s) => s.sectionKey === key);
    return found ? found.orderIndex : fallback;
  };
  const topBanners = (curation?.banners || []).filter((b: any) => b.position === 'HERO_TOP');
  const midBanners = (curation?.banners || []).filter((b: any) => b.position === 'MID_PAGE');

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 flex flex-col">
      {topBanners.length > 0 && (
        <div className="max-w-7xl mx-auto w-full px-4 pt-4" style={{ order: -1 }}>
          {topBanners.map((b: any) => (
            <a
              key={b.id}
              href={b.linkUrl || '#'}
              className="block rounded-2xl overflow-hidden border border-slate-800 hover:border-emerald-500/40 transition-colors"
            >
              <img src={b.imageUrl} alt={b.title} className="w-full h-28 sm:h-40 object-cover" />
            </a>
          ))}
        </div>
      )}

      {/* 1. Welcome Hero & Multi-Sport Live Match Hub */}
      <section
        className={`sg-hero-gradient border-b border-slate-800/80 py-6 sm:py-8 px-4 ${!isSectionEnabled('HERO_MATCHES') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('HERO_MATCHES', 0) }}
      >
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase sg-primary-text">
                <Radio className="w-3.5 h-3.5" style={{ color: 'var(--live)' }} aria-hidden="true" />
                <span>Sports Ghuru • Multi-Sport Arena</span>
              </div>
              <h1 className="text-[28px] sm:text-[34px] leading-tight font-extrabold sg-text-ink tracking-tight mt-1.5">
                Live Scores. Verified Athletes. Chennai Sport.
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Match preview filter">
              {(['LIVE', 'UPCOMING', 'COMPLETED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={matchPreviewTab === tab}
                  onClick={() => setMatchPreviewTab(tab)}
                  className={`${matchPreviewTab === tab ? 'sg-btn-primary' : 'sg-btn-secondary'} touch-target text-xs`}
                >
                  {tab === 'LIVE' ? 'Live Now' : tab === 'UPCOMING' ? 'Upcoming' : 'Results'}
                </button>
              ))}
              <Link
                to="/scores"
                className="sg-btn-secondary touch-target text-xs"
              >
                All Matches <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading matches">
              {[0, 1, 2].map((i) => (
                <div key={i} className="sg-card p-5 space-y-3 animate-pulse" aria-hidden="true">
                  <div className="h-4 w-32 rounded" style={{ background: 'var(--sg-chip-bg)' }} />
                  <div className="h-9 w-24 rounded" style={{ background: 'var(--sg-chip-bg)' }} />
                  <div className="h-9 w-20 rounded" style={{ background: 'var(--sg-chip-bg)' }} />
                  <div className="h-3 w-40 rounded" style={{ background: 'var(--sg-chip-bg)' }} />
                </div>
              ))}
            </div>
          ) : shownMatches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {shownMatches.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <div className="sg-card p-8 text-center space-y-2">
              <span className="sg-live-dot animate-pulse mx-auto" style={{ width: 10, height: 10 }} aria-hidden="true" />
              <p className="text-base font-bold sg-text-ink">
                {matchPreviewTab === 'LIVE'
                  ? 'No live matches right now'
                  : matchPreviewTab === 'UPCOMING'
                    ? 'No upcoming matches scheduled'
                    : 'No results yet'}
              </p>
              <p className="text-sm sg-muted-text">
                {matchPreviewTab === 'LIVE'
                  ? 'Fixtures are being set up — check what is coming up next.'
                  : matchPreviewTab === 'UPCOMING'
                    ? 'New fixtures are added by academies and organisers regularly.'
                    : 'Completed match results will appear here with verified scorecards.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                {matchPreviewTab !== 'UPCOMING' && (
                  <button type="button" onClick={() => setMatchPreviewTab('UPCOMING')} className="sg-btn-primary touch-target text-xs">
                    See upcoming fixtures
                  </button>
                )}
                <Link to="/scores" className="sg-btn-secondary touch-target text-xs">
                  Score Center <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 1.2 Interactive 7-Sport Selector Hub */}
      <section
        className={`max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-7 space-y-3 ${!isSectionEnabled('SPORTS_GRID') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('SPORTS_GRID', 2) }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-xl font-black text-white">Explore Supported Sports</h2>
            <p className="text-xs text-slate-400">Tap any sport for live matches, fixtures &amp; rule-driven scorecards</p>
          </div>
          <Link to="/leaderboards" className="text-xs font-black text-amber-400 hover:text-amber-300 flex items-center gap-1">
            Leaderboards <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <SportSelectorGrid
          variant="cards"
          selectedSport=""
          counts={sportMatchCounts}
          onSelect={(sp) => navigate(`/scores?sport=${encodeURIComponent(sp)}`)}
        />
      </section>

      {/* 1.5 Quick Action Spotlight Strip (High Visibility on Mobile & Desktop) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        {(preferredLocality || preferredSports.length > 0 || followedItems.length > 0) && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-black uppercase text-xs">
                {language === 'ta' ? 'உங்களுக்கானது • For You' : 'Personalized Feed'}
              </span>
              {preferredLocality && (
                <Link to={`/academies?locality=${encodeURIComponent(preferredLocality)}`} className="text-slate-200 hover:text-emerald-400 font-semibold">
                  {preferredLocality}
                </Link>
              )}
              {preferredSports.slice(0, 3).map((sp) => (
                <Link key={sp} to={`/news?sport=${encodeURIComponent(sp)}`} className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 hover:text-white font-bold">
                  {sp}
                </Link>
              ))}
              {followedItems.length > 0 && (
                <span className="text-amber-400 font-bold">{followedItems.length} Following</span>
              )}
            </div>
            <Link to="/leaderboards" className="text-amber-400 hover:text-amber-300 font-black flex items-center gap-1">
              {language === 'ta' ? 'தரவரிசை / Leaderboards' : 'Leaderboards & Player of the Week'} →
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Link
            to="/matches"
            className="group bg-gradient-to-br from-emerald-950/80 to-slate-900 border border-emerald-500/30 hover:border-emerald-400 rounded-2xl p-4 transition-all flex items-start gap-3 shadow-lg"
          >
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white group-hover:text-emerald-300 truncate">
                Live Match Scoring
              </div>
              <div className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                Score Cricket, Football, Badminton & Kabaddi live
              </div>
            </div>
          </Link>

          <Link
            to="/athletes"
            className="group bg-gradient-to-br from-blue-950/80 to-slate-900 border border-blue-500/30 hover:border-blue-400 rounded-2xl p-4 transition-all flex items-start gap-3 shadow-lg"
          >
            <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-400 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white group-hover:text-blue-300 truncate">
                Athlete Profiles
              </div>
              <div className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                Verified career stats & shareable portfolios
              </div>
            </div>
          </Link>

          <Link
            to="/academies"
            className="group bg-gradient-to-br from-amber-950/60 to-slate-900 border border-amber-500/30 hover:border-amber-400 rounded-2xl p-4 transition-all flex items-start gap-3 shadow-lg"
          >
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white group-hover:text-amber-300 truncate">
                Free Academy Trials
              </div>
              <div className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                Book 100% free trial sessions in Chennai
              </div>
            </div>
          </Link>

          <Link
            to="/news?sport=GIRLS_SPORTS"
            className="group bg-gradient-to-br from-pink-950/70 to-slate-900 border border-pink-500/30 hover:border-pink-400 rounded-2xl p-4 transition-all flex items-start gap-3 shadow-lg"
          >
            <div className="p-2.5 rounded-xl bg-pink-500/20 text-pink-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white group-hover:text-pink-300 truncate">
                Girls & Women Sports
              </div>
              <div className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                Open selection trials, scholarships & leagues
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Top News Grid (Lead Editorial + Trending Desk) */}
      <section
        className={`max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 pb-10 ${!isSectionEnabled('NEWS_DESK') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('NEWS_DESK', 1) }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Lead Story */}
          <div className="lg:col-span-8 space-y-6">
            {leadStory && (
              <Link
                to={`/news/${leadStory.slug}`}
                className="group block relative overflow-hidden sg-card hover:border-[var(--primary)] transition-all"
              >
                <div className="relative h-80 sm:h-[400px] w-full overflow-hidden">
                  <img
                    src={leadStory.imageUrl}
                    alt={leadStory.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    loading="eager" fetchPriority="high" decoding="async"
                  />
                  <div className="absolute inset-0 sg-hero-scrim" aria-hidden="true" />

                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="bg-emerald-500 text-slate-950 text-xs font-black uppercase px-3 py-1 rounded-full">
                      {leadStory.sport}
                    </span>
                    {leadStory.isBreaking && (
                      <span className="bg-red-600 text-white text-xs font-black uppercase px-3 py-1 rounded-full flex items-center gap-1 animate-pulse">
                        <Flame className="w-3.5 h-3.5 fill-white" /> BREAKING
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sg-muted-text mb-2">
                    <span>{leadStory.authorName}</span>
                    <span aria-hidden="true">•</span>
                    <span>{leadStory.readTimeMinutes} min read</span>
                    {Number(leadStory.viewsCount || 0) > 0 && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span className="sg-primary-text font-semibold tabular-nums">{Number(leadStory.viewsCount).toLocaleString('en-IN')} reads</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-[26px] sm:text-[32px] font-extrabold sg-text-ink leading-tight">
                    {leadStory.title}
                  </h2>

                  <p className="mt-3 sg-muted-text text-[15px] line-clamp-2 leading-relaxed">
                    {leadStory.summary}
                  </p>

                  <div className="mt-4 flex items-center gap-1 text-xs font-bold sg-primary-text group-hover:translate-x-1 transition-transform">
                    Read Complete Editorial Story <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            )}

            {/* Secondary 3-Story Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {secondaryStories.map((story) => (
                <NewsCard key={story.id} story={story} imageHeightClass="h-36" footerLeft={`${story.readTimeMinutes}m`} />
              ))}
            </div>
          </div>

          {/* Right Column: Trending News Desk + Upcoming Competitions */}
          <div className="lg:col-span-4 space-y-6">
            <div className="sg-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 sg-chip-neutral rounded-xl sg-primary-text">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold sg-text-ink text-base">Top Trending News</h3>
                  <p className="text-xs sg-muted-text uppercase tracking-wider">Most Read Across Tamil Nadu</p>
                </div>
              </div>

              <div className="divide-y divide-slate-800">
                {trendingNews.slice(0, 4).map((t, idx) => (
                  <Link
                    key={t.id}
                    to={`/news/${t.slug}`}
                    className="group py-3 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <span className="text-[20px] leading-none font-extrabold sg-primary-text w-7 shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase sg-primary-text block">
                        {t.sport}
                      </span>
                      <h4 className="text-sm font-semibold sg-text-ink transition-colors leading-snug line-clamp-2">
                        {t.title}
                      </h4>
                      <span className="text-xs sg-muted-text mt-1 block tabular-nums">
                        {Number(t.viewsCount || 0) > 0 ? `${Number(t.viewsCount).toLocaleString('en-IN')} reads • ` : ''}{t.readTimeMinutes} min
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Upcoming Marquee Competitions Box */}
            <div className="sg-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 sg-primary-text" />
                  <h3 className="font-bold sg-text-ink text-base">Upcoming Competitions</h3>
                </div>
                <Link
                  to="/events"
                  className="text-xs font-bold sg-primary-text hover:underline inline-flex items-center gap-0.5"
                >
                  View All <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-3">
                {sportsEvents.slice(0, 2).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl p-3 flex flex-col justify-between"
                    style={{ border: '1px solid var(--border)' }}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide mb-1">
                        <span className="sg-primary-text">{ev.sport}</span>
                        {ev.prizePool && <span className="text-amber-600 dark:text-amber-300 normal-case">{ev.prizePool}</span>}
                      </div>
                      <h4 className="font-semibold text-[13px] sg-text-ink leading-tight">
                        {ev.title}
                      </h4>
                      <p className="text-xs sg-muted-text mt-1">
                        {ev.venue}, {ev.city}
                      </p>
                    </div>
                    <div className="mt-2.5 pt-2 flex items-center justify-between text-xs" style={{ borderTop: '1px solid var(--border)' }}>
                      <span className="font-bold sg-text-ink tabular-nums">
                        {new Date(ev.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                      <Link
                        to="/events"
                        className="sg-primary-text font-bold hover:underline inline-flex items-center gap-0.5 min-h-[28px]"
                      >
                        Register <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PROMINENT VERIFIED ACADEMY & USER ECOSYSTEM SECTION */}
      <section
        className={`bg-slate-900/60 border-t border-b border-slate-800 py-16 ${!isSectionEnabled('ACADEMIES') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('ACADEMIES', 3) }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-3">
                <ShieldCheck className="w-4 h-4" />
                <span>VERIFIED CHENNAI SPORTS ACADEMY NETWORK</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                Train with Verified Sports Academies & Certified Coaches
              </h2>
              <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
                Inspect physical facilities, certified coaches, and student ratings. Book a <span className="text-emerald-400 font-bold">100% Free Trial Session</span> directly with no upfront commitment.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/academies"
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-1.5"
              >
                <span>Browse All Academies</span>
                <ChevronRight className="w-4 h-4" />
              </Link>

              <Link
                to="/list-your-academy"
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-lg shadow-emerald-500/20"
              >
                List Your Academy
              </Link>
            </div>
          </div>

          {/* Sport & Locality Filter Chips */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Sport Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                onClick={() => handleFilterAcademies('ALL', selectedLocality)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedSport === 'ALL'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                All Sports
              </button>
              {['GIRLS_SPORTS', 'Silambam', 'Boxing', 'Hockey', 'Cricket', 'Badminton', 'Football', 'Tennis', 'Swimming', 'Basketball'].map((sp) => (
                <button
                  key={sp}
                  onClick={() => handleFilterAcademies(sp, selectedLocality)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                    selectedSport === sp
                      ? sp === 'GIRLS_SPORTS'
                        ? 'bg-pink-600 text-white'
                        : 'bg-emerald-500 text-slate-950'
                      : sp === 'GIRLS_SPORTS'
                      ? 'bg-pink-950/60 text-pink-300 border border-pink-700/50 hover:bg-pink-900/60'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {sp === 'GIRLS_SPORTS' ? 'Girls Batches' : sp === 'Silambam' ? 'Silambam' : sp === 'Boxing' ? 'Boxing' : sp === 'Hockey' ? 'Hockey' : sp}
                </button>
              ))}
            </div>

            {/* Locality Selector */}
            <div className="w-full md:w-64 shrink-0">
              <select
                value={selectedLocality}
                onChange={(e) => handleFilterAcademies(selectedSport, e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-semibold"
              >
                <option value="">All Chennai Areas (Adyar, Anna Nagar...)</option>
                {CHENNAI_LOCALITIES.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Academies Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {academies.map((ac) => (
              <AcademyCard key={ac.id} academy={ac} onBookTrial={(a) => setTrialAcademy(a)} />
            ))}
          </div>

          {/* User Experience & Community Confidence Block */}
          <div className="mt-16 bg-gradient-to-r from-blue-950/80 via-slate-900 to-emerald-950/80 border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-2xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
              <div className="flex flex-col items-center md:items-start">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
                  <Compass className="w-6 h-6" />
                </div>
                <h4 className="font-black text-lg text-white">1. Discover & Compare</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Browse transparent pricing, turf photos, safety clearance, and certified coach qualifications across Chennai.
                </p>
              </div>

              <div className="flex flex-col items-center md:items-start">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
                  <Calendar className="w-6 h-6" />
                </div>
                <h4 className="font-black text-lg text-white">2. Book 100% Free Trial</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Choose your convenient date and morning/evening slot. No booking fee, no credit card required.
                </p>
              </div>

              <div className="flex flex-col items-center md:items-start">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
                  <Trophy className="w-6 h-6" />
                </div>
                <h4 className="font-black text-lg text-white">3. Train & Compete</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Experience on-field coaching, receive technical feedback, and enroll only if you and your child love the academy.
                </p>
              </div>
            </div>

            {/* Athlete Callout Bar */}
            <div className="mt-10 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">25,000+ Chennai Athletes & Parents</div>
                  <div className="text-xs text-slate-400">Join our growing community and unlock professional sports training</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to="/register"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors shadow-lg shadow-blue-600/20"
                >
                  Create Athlete Profile
                </Link>
                <Link
                  to="/list-your-academy"
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs border border-slate-700 transition-colors"
                >
                  Academy Owner Partner
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. DEDICATED SPOTLIGHT: EMPOWERING GIRLS IN SPORTS / பெண்கள் விளையாட்டு அரங்கம் */}
      <section
        className={`bg-gradient-to-b from-slate-950 via-pink-950/20 to-slate-950 border-t border-b border-pink-900/30 py-16 ${!isSectionEnabled('GIRLS_SPOTLIGHT') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('GIRLS_SPOTLIGHT', 4) }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/20 border border-pink-500/40 text-pink-300 text-xs font-black mb-3">
                <Sparkles className="w-4 h-4 text-pink-400" />
                <span>VEERA MAGAL: GIRLS & WOMEN IN SPORTS</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-3">
                <span>Empowering Girls in Sports</span>
                <span className="text-pink-400 text-2xl sm:text-3xl font-bold font-serif hidden sm:inline">| பெண்கள் விளையாட்டு அரங்கம்</span>
              </h2>
              <p className="mt-2 text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                Dedicated spotlight on Tamil Nadu’s rising female champions, girls-only selection trials, certified women coaches, and child-safe academy batches.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/news?sport=GIRLS_SPORTS"
                className="px-5 py-2.5 bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-600/20 transition-all flex items-center gap-1.5"
              >
                <span>Girls Sports News Desk</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
              <Link
                to="/academies?sport=GIRLS_SPORTS"
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-pink-300 border border-pink-500/30 font-bold text-xs rounded-xl transition-all"
              >
                Girls Batches & Free Trials
              </Link>
            </div>
          </div>

          {/* 3 Impact Stat Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <div className="bg-slate-900/80 border border-pink-900/40 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-white font-bold text-sm">100% Free Selection Trials</h4>
                <p className="text-xs text-slate-400 mt-0.5">TNCA U-15/U-19 Girls Cricket, SDAT Silambam & Boxing trials.</p>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-pink-900/40 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-white font-bold text-sm">Certified Women Coaches</h4>
                <p className="text-xs text-slate-400 mt-0.5">NIS, BWF, BCCI, and FIBA accredited female mentors.</p>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-pink-900/40 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-white font-bold text-sm">Safe Campus & Locker Suites</h4>
                <p className="text-xs text-slate-400 mt-0.5">CCTV monitored, dedicated girls changing rooms & female staff.</p>
              </div>
            </div>
          </div>

          {/* Girls News Stories Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {girlsStories.map((item) => (
              <NewsCard key={item.id} story={item} accent="pink" showSummary />
            ))}
          </div>

          {/* Girls Selection Trials & Competitions Strip */}
          {girlsEvents.length > 0 && (
            <div className="bg-slate-900/90 border border-pink-900/40 rounded-3xl p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-5 h-5 text-pink-400" />
                  <div>
                    <h3 className="font-black text-white text-lg">Girls Open Selection Trials & Championships</h3>
                    <p className="text-xs text-slate-400">Register directly for district & state scouting camps</p>
                  </div>
                </div>
                <Link
                  to="/events?sport=GIRLS_SPORTS"
                  className="text-xs font-bold text-pink-400 hover:text-pink-300 flex items-center gap-1"
                >
                  View All Girls Events <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {girlsEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="bg-slate-950/80 border border-slate-800 hover:border-pink-500/30 rounded-2xl p-4 flex flex-col justify-between transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-pink-400 font-bold mb-2">
                        <span className="uppercase">{ev.sport} • {ev.eventType?.replace('_', ' ')}</span>
                        {ev.entryFeeInr === 0 ? (
                          <span className="text-emerald-400 font-extrabold uppercase">FREE ENTRY</span>
                        ) : (
                          <span className="text-amber-400 font-bold">₹{ev.entryFeeInr}</span>
                        )}
                      </div>
                      <h4 className="font-bold text-sm text-white leading-snug line-clamp-2">
                        {ev.title}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {ev.eligibility}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-semibold">{ev.venue}</span>
                      <Link
                        to="/events"
                        className="text-pink-400 font-bold hover:underline"
                      >
                        Register →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. Sport-Specific Editorial Rows (Cricket & Football) */}
      <section
        className={`max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 space-y-12 ${!isSectionEnabled('CRICKET_NEWS') ? 'hidden' : ''}`}
        style={{ order: getSectionOrder('CRICKET_NEWS', 5) }}
      >
        <div>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-400 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white">Cricket Desk</h2>
                <p className="text-xs text-slate-400">IPL, Chennai Super Kings, TNCA Senior League & Grassroots Cricket</p>
              </div>
            </div>
            <Link
              to="/news?sport=Cricket"
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              More Cricket News <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {cricketStories.map((item) => (
              <NewsCard key={item.id} story={item} accent="blue" showSummary />
            ))}
          </div>
        </div>
      </section>

      {midBanners.length > 0 && (
        <div className="max-w-7xl mx-auto w-full px-4 pb-8" style={{ order: 5 }}>
          {midBanners.map((b: any) => (
            <a
              key={b.id}
              href={b.linkUrl || '#'}
              className="block rounded-2xl overflow-hidden border border-slate-800 hover:border-emerald-500/40 transition-colors"
            >
              <img src={b.imageUrl} alt={b.title} className="w-full h-28 sm:h-36 object-cover" />
            </a>
          ))}
        </div>
      )}

      {/* 6. Featured Tournaments */}
      {isSectionEnabled('FEATURED_TOURNAMENTS') && tournaments.length > 0 && (
        <section
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-12 space-y-4"
          style={{ order: getSectionOrder('FEATURED_TOURNAMENTS', 6) }}
        >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg sm:text-2xl font-black text-white">Featured Tournaments</h2>
                  <p className="text-xs text-slate-400">Open registrations, knockout draws &amp; points tables</p>
                </div>
                <Link to="/tournaments" className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
                  All Tournaments <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {tournaments.map((t) => (
                  <Link
                    key={t.id}
                    to={t.slug ? `/tournaments/${t.slug}` : '/tournaments'}
                    className="bg-brand-card border border-slate-800 hover:border-blue-500/50 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-bold">
                          {t.sport}
                        </span>
                        {t.hasLiveMatches && (
                          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black inline-flex items-center gap-1 animate-pulse">
                            LIVE
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-black text-white mt-2 line-clamp-2">{t.title}</h3>
                      {Array.isArray(t.liveFixtures) && t.liveFixtures[0] ? (
                        <p className="text-[11px] font-black text-emerald-300 mt-1 truncate tabular-nums">
                          {t.liveFixtures[0].team1Name} ({t.liveFixtures[0].team1Score || '0'}) vs {t.liveFixtures[0].team2Name} ({t.liveFixtures[0].team2Score || '0'})
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 mt-1 truncate">{t.venue}, {t.city}</p>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-emerald-300 font-bold">
                      <span>{t.startDate}</span>
                      <span>View Draw →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
        </section>
      )}

      {/* 7. Trending Verified Athletes */}
      {isSectionEnabled('TRENDING_ATHLETES') && trendingAthletes.length > 0 && (
        <section
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-16 space-y-4"
          style={{ order: getSectionOrder('TRENDING_ATHLETES', 7) }}
        >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg sm:text-2xl font-black text-white">Trending Verified Athletes</h2>
                  <p className="text-xs text-slate-400">Track Player DNA, match records &amp; verified milestones</p>
                </div>
                <Link to="/athletes" className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
                  All Athletes <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {trendingAthletes.map((ath) => (
                  <AthleteCard key={ath.id} athlete={ath} />
                ))}
              </div>
            </div>
        </section>
      )}

      {/* Trial Booking Modal Mounted */}
      {trialAcademy && (
        <TrialRequestModal
          isOpen={!!trialAcademy}
          onClose={() => setTrialAcademy(null)}
          academyId={trialAcademy.id}
          academyName={trialAcademy.name}
          sports={trialAcademy.sports || JSON.parse(trialAcademy.sportsJson || '["Cricket"]')}
        />
      )}
    </div>
  );
};
