import React, { useState, useEffect } from 'react';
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
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { preferredLocality, preferredSports, language, followedItems } = usePreferences();

  // News & Sports Data
  const [news, setNews] = useState<any[]>([]);
  const [breakingNews, setBreakingNews] = useState<any[]>([]);
  const [trendingNews, setTrendingNews] = useState<any[]>([]);
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [sportsEvents, setSportsEvents] = useState<any[]>([]);

  // Academies & User Ecosystem Data
  const [academies, setAcademies] = useState<any[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>('ALL');
  const [selectedLocality, setSelectedLocality] = useState<string>('');
  const [academySearch, setAcademySearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Trial Modal State
  const [trialAcademy, setTrialAcademy] = useState<any | null>(null);

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [newsRes, breakingRes, trendRes, scoresRes, eventsRes, acRes] =
          await Promise.all([
            api.get('/news?limit=10'),
            api.get('/news/breaking'),
            api.get('/news/trending'),
            api.get('/scores/live'),
            api.get('/events'),
            api.get('/academies?limit=8'),
          ]);

        if (newsRes.data.success) setNews(newsRes.data.data || []);
        if (breakingRes.data.success) setBreakingNews(breakingRes.data.data || []);
        if (trendRes.data.success) setTrendingNews(trendRes.data.data || []);
        if (scoresRes.data.success) setLiveMatches(scoresRes.data.data || []);
        if (eventsRes.data.success) setSportsEvents(eventsRes.data.data || []);
        if (acRes.data.success) setAcademies(acRes.data.data || []);
      } catch (err) {
        console.error('Failed to load homepage data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 1. Live Match Scoreboard Strip */}
      <section className="bg-slate-900/90 border-b border-slate-800 py-3 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            <span className="text-xs font-black tracking-wider uppercase text-red-400 flex items-center gap-1">
              <Radio className="w-3.5 h-3.5" /> LIVE MATCH CENTER
            </span>
          </div>

          <Link
            to="/scores"
            className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            All Live Matches <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Matches Horizontal Scroll */}
        <div className="max-w-7xl mx-auto flex items-stretch gap-3 overflow-x-auto no-scrollbar scrollbar-none pb-1">
          {liveMatches.slice(0, 4).map((m) => (
            <Link
              key={m.id}
              to="/scores"
              className="min-w-[280px] sm:min-w-[320px] bg-slate-950/80 hover:bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-3 flex flex-col justify-between transition-all group shrink-0"
            >
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold mb-2">
                  <span className="uppercase text-emerald-400">{m.sport} • {m.tournamentName}</span>
                  {m.status === 'LIVE' ? (
                    <span className="text-red-400 flex items-center gap-1 animate-pulse">
                      ● LIVE
                    </span>
                  ) : (
                    <span className="text-slate-400">{m.status}</span>
                  )}
                </div>

                <div className="space-y-1.5 my-2">
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span className="text-white group-hover:text-emerald-400 transition-colors">
                      {m.team1Name}
                    </span>
                    <span className="text-white font-extrabold">{m.team1Score || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span className="text-slate-300">{m.team2Name}</span>
                    <span className="text-slate-300 font-extrabold">{m.team2Score || '-'}</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-blue-400 font-semibold truncate pt-2 border-t border-slate-800/80">
                {m.statusDetail}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 1.5 Quick Action Spotlight Strip (High Visibility on Mobile & Desktop) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        {(preferredLocality || preferredSports.length > 0 || followedItems.length > 0) && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-black uppercase text-[10px]">
                {language === 'ta' ? 'உங்களுக்கானது • For You' : 'Personalized Feed'}
              </span>
              {preferredLocality && (
                <Link to={`/academies?locality=${encodeURIComponent(preferredLocality)}`} className="text-slate-200 hover:text-emerald-400 font-semibold">
                  📍 {preferredLocality}
                </Link>
              )}
              {preferredSports.slice(0, 3).map((sp) => (
                <Link key={sp} to={`/news?sport=${encodeURIComponent(sp)}`} className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 hover:text-white font-bold">
                  {sp}
                </Link>
              ))}
              {followedItems.length > 0 && (
                <span className="text-amber-400 font-bold">🔔 {followedItems.length} Following</span>
              )}
            </div>
            <Link to="/leaderboards" className="text-amber-400 hover:text-amber-300 font-black flex items-center gap-1">
              🥇 {language === 'ta' ? 'தரவரிசை / Leaderboards' : 'Leaderboards & Player of the Week'} →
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
              <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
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
              <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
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
              <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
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
              <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                Open selection trials, scholarships & leagues
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Top News Grid (Lead Editorial + Trending Desk) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Lead Story */}
          <div className="lg:col-span-8 space-y-6">
            {leadStory && (
              <Link
                to={`/news/${leadStory.slug}`}
                className="group block relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-emerald-500/50 transition-all shadow-2xl"
              >
                <div className="relative h-80 sm:h-[400px] w-full overflow-hidden">
                  <img
                    src={leadStory.imageUrl}
                    alt={leadStory.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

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

                <div className="p-6 sm:p-8 -mt-24 relative z-10">
                  <div className="flex items-center gap-3 text-xs text-slate-400 mb-2">
                    <span>{leadStory.authorName}</span>
                    <span>•</span>
                    <span>{leadStory.readTimeMinutes} min read</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-semibold">{leadStory.viewsCount} reads</span>
                  </div>

                  <h1 className="text-2xl sm:text-4xl font-black text-white group-hover:text-emerald-400 transition-colors leading-tight">
                    {leadStory.title}
                  </h1>

                  <p className="mt-3 text-slate-300 text-sm sm:text-base line-clamp-2 leading-relaxed">
                    {leadStory.summary}
                  </p>

                  <div className="mt-4 flex items-center gap-1 text-xs font-bold text-emerald-400 group-hover:translate-x-1 transition-transform">
                    Read Complete Editorial Story <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            )}

            {/* Secondary 3-Story Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {secondaryStories.map((story) => (
                <Link
                  key={story.id}
                  to={`/news/${story.slug}`}
                  className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div className="relative h-36 overflow-hidden">
                    <img
                      src={story.imageUrl}
                      alt={story.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-2 left-2 bg-slate-950/90 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded">
                      {story.sport}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h3 className="font-bold text-xs sm:text-sm text-white group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                      {story.title}
                    </h3>
                    <div className="mt-2 text-[10px] text-slate-400 flex items-center justify-between">
                      <span>{story.readTimeMinutes}m</span>
                      <span className="text-blue-400 font-semibold flex items-center">
                        Read <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Right Column: Trending News Desk + Upcoming Competitions */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-red-950/60 border border-red-800/50 rounded-xl text-red-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">Top Trending News</h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Most Read Across Tamil Nadu</p>
                </div>
              </div>

              <div className="divide-y divide-slate-800">
                {trendingNews.slice(0, 4).map((t, idx) => (
                  <Link
                    key={t.id}
                    to={`/news/${t.slug}`}
                    className="group py-3 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <span className="text-xl font-black text-slate-700 group-hover:text-emerald-400 transition-colors w-6 shrink-0">
                      0{idx + 1}
                    </span>
                    <div>
                      <span className="text-[9px] font-extrabold uppercase text-emerald-400 block">
                        {t.sport}
                      </span>
                      <h4 className="text-xs font-bold text-slate-200 group-hover:text-white transition-colors leading-snug line-clamp-2">
                        {t.title}
                      </h4>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        {t.viewsCount} reads • {t.readTimeMinutes} min
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Upcoming Marquee Competitions Box */}
            <div className="bg-gradient-to-br from-blue-950/60 to-slate-900 border border-blue-900/40 rounded-3xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-black text-white text-base">Upcoming Competitions</h3>
                </div>
                <Link
                  to="/events"
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300"
                >
                  View All
                </Link>
              </div>

              <div className="space-y-3">
                {sportsEvents.slice(0, 2).map((ev) => (
                  <div
                    key={ev.id}
                    className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-emerald-400 font-bold mb-1">
                        <span>{ev.sport}</span>
                        {ev.prizePool && <span className="text-amber-400">{ev.prizePool}</span>}
                      </div>
                      <h4 className="font-bold text-xs text-white leading-tight">
                        {ev.title}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {ev.venue}, {ev.city}
                      </p>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        {new Date(ev.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                      <Link
                        to="/events"
                        className="text-emerald-400 font-bold hover:underline"
                      >
                        Register →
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
      <section className="bg-slate-900/60 border-t border-b border-slate-800 py-16">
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
                  {sp === 'GIRLS_SPORTS' ? '👧 Girls Batches' : sp === 'Silambam' ? '🎋 Silambam' : sp === 'Boxing' ? '🥊 Boxing' : sp === 'Hockey' ? '🏒 Hockey' : sp}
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
            {academies.map((ac) => {
              const sportsList = ac.sports || JSON.parse(ac.sportsJson || '[]');
              const localities = ac.locations?.map((l: any) => l.locality).join(', ') || 'Chennai';

              return (
                <div
                  key={ac.id}
                  className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-2xl hover:shadow-emerald-500/5"
                >
                  <div>
                    {/* Academy Photo */}
                    <div className="relative h-44 w-full overflow-hidden">
                      <img
                        src={ac.coverPhotoUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80'}
                        alt={ac.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />

                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="bg-emerald-500 text-slate-950 font-black text-[10px] uppercase px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> VERIFIED
                        </span>
                        {ac.isFeatured && (
                          <span className="bg-amber-500 text-slate-950 font-bold text-[10px] px-2 py-0.5 rounded-md">
                            ⭐ FEATURED
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-3 right-3 bg-slate-950/90 text-amber-400 font-black text-xs px-2 py-1 rounded-lg flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{ac.ratingAvg?.toFixed(1) || '4.9'}</span>
                      </div>
                    </div>

                    {/* Academy Details */}
                    <div className="p-5">
                      <div className="flex flex-wrap gap-1 mb-2">
                        {sportsList.slice(0, 2).map((s: string) => (
                          <span
                            key={s}
                            className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 text-blue-400"
                          >
                            {s}
                          </span>
                        ))}
                      </div>

                      <h3 className="font-bold text-base text-white group-hover:text-emerald-400 transition-colors leading-snug line-clamp-1">
                        {ac.name}
                      </h3>

                      <p className="mt-1 text-xs text-slate-400 flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{localities}</span>
                      </p>

                      <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Monthly Fee</span>
                          <span className="font-bold text-white">₹{ac.monthlyFeeStarting || '2,500'}/mo</span>
                        </div>

                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-1 rounded-md border border-emerald-900/50">
                          Free Trial Available
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action CTAs */}
                  <div className="p-5 pt-0 grid grid-cols-2 gap-2">
                    <Link
                      to={`/academies/${ac.slug}`}
                      className="text-center py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition-colors"
                    >
                      View Academy
                    </Link>

                    <button
                      onClick={() => setTrialAcademy(ac)}
                      className="py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-md shadow-emerald-500/20 active:scale-95"
                    >
                      Book Free Trial
                    </button>
                  </div>
                </div>
              );
            })}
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
      <section className="bg-gradient-to-b from-slate-950 via-pink-950/20 to-slate-950 border-t border-b border-pink-900/30 py-16">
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
              <Link
                key={item.id}
                to={`/news/${item.slug}`}
                className="group bg-slate-900 border border-slate-800 hover:border-pink-500/50 rounded-2xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-xl hover:shadow-pink-500/5"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                  <span className="absolute top-2 left-2 bg-pink-600/90 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded shadow-sm">
                    {item.sport}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <h3 className="font-bold text-sm text-white group-hover:text-pink-300 transition-colors line-clamp-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {item.summary}
                  </p>
                  <div className="mt-4 pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>{item.authorName}</span>
                    <span className="text-pink-400 font-bold flex items-center">
                      Read <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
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
                      <div className="flex items-center justify-between text-[10px] text-pink-400 font-bold mb-2">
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🏏</span>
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
              <Link
                key={item.id}
                to={`/news/${item.slug}`}
                className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2 left-2 bg-slate-900/90 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded">
                    Cricket
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <h3 className="font-bold text-sm text-white group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {item.summary}
                  </p>
                  <div className="mt-4 pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>{item.authorName}</span>
                    <span className="text-blue-400 font-semibold">Read Story →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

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
