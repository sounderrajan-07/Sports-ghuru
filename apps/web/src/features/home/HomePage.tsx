import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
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
} from 'lucide-react';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();

  // Data states
  const [news, setNews] = useState<any[]>([]);
  const [breakingNews, setBreakingNews] = useState<any[]>([]);
  const [trendingNews, setTrendingNews] = useState<any[]>([]);
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [sportsEvents, setSportsEvents] = useState<any[]>([]);
  const [featuredAcademies, setFeaturedAcademies] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search state for academies
  const [selectedSport, setSelectedSport] = useState<string>('');
  const [selectedLocality, setSelectedLocality] = useState<string>('');

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [newsRes, breakingRes, trendRes, scoresRes, eventsRes, acRes] = await Promise.all([
          api.get('/news?limit=10'),
          api.get('/news/breaking'),
          api.get('/news/trending'),
          api.get('/scores/live'),
          api.get('/events'),
          api.get('/academies/featured'),
        ]);

        if (newsRes.data.success) setNews(newsRes.data.data || []);
        if (breakingRes.data.success) setBreakingNews(breakingRes.data.data || []);
        if (trendRes.data.success) setTrendingNews(trendRes.data.data || []);
        if (scoresRes.data.success) setLiveMatches(scoresRes.data.data || []);
        if (eventsRes.data.success) setSportsEvents(eventsRes.data.data || []);
        if (acRes.data.success) setFeaturedAcademies(acRes.data.data || []);
      } catch (err) {
        console.error('Failed to load homepage data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const handleSearchAcademies = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedSport) params.set('sport', selectedSport);
    if (selectedLocality) params.set('locality', selectedLocality);
    navigate(`/academies?${params.toString()}`);
  };

  const leadStory = news.length > 0 ? news[0] : null;
  const secondaryStories = news.length > 1 ? news.slice(1, 4) : [];
  const cricketStories = news.filter((n) => n.sport === 'Cricket').slice(0, 3);
  const footballStories = news.filter((n) => n.sport === 'Football').slice(0, 3);
  const kabaddiStories = news.filter((n) => n.sport === 'Kabaddi').slice(0, 3);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 1. Live Match Scoreboard Carousel / Strip */}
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
        <div className="max-w-7xl mx-auto flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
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

      {/* 2. Top News Grid (Lead Story + Trending Sidebar) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Lead & Secondary Headlines (Col 8) */}
          <div className="lg:col-span-8 space-y-6">
            {leadStory && (
              <Link
                to={`/news/${leadStory.slug}`}
                className="group block relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-emerald-500/50 transition-all shadow-2xl"
              >
                <div className="relative h-80 sm:h-[420px] w-full overflow-hidden">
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

            {/* Secondary 3-Card Grid */}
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

          {/* Right Column: Trending News + Marquee Competitions (Col 4) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Trending Top 5 Stories */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
              <div className="flex items-center gap-2 mb-5">
                <div className="p-2 bg-red-950/60 border border-red-800/50 rounded-xl text-red-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">Top Trending News</h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Most Read Across Tamil Nadu</p>
                </div>
              </div>

              <div className="divide-y divide-slate-800">
                {trendingNews.slice(0, 5).map((t, idx) => (
                  <Link
                    key={t.id}
                    to={`/news/${t.slug}`}
                    className="group py-3.5 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <span className="text-xl font-black text-slate-700 group-hover:text-emerald-400 transition-colors w-6 shrink-0">
                      #{idx + 1}
                    </span>
                    <div>
                      <span className="text-[9px] font-extrabold uppercase text-emerald-400 block">
                        {t.sport}
                      </span>
                      <h4 className="text-xs font-bold text-slate-200 group-hover:text-white transition-colors leading-snug line-clamp-2">
                        {t.title}
                      </h4>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        {t.viewsCount} reads • {t.readTimeMinutes} min read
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
                {sportsEvents.slice(0, 3).map((ev) => (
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

      {/* 3. Sport Specific Editorial Categories: Cricket, Football, Kabaddi */}
      <section className="bg-slate-900/60 border-t border-b border-slate-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Cricket Spotlight */}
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

          {/* Football & Kabaddi Split Rows */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-8 border-t border-slate-800">
            {/* Football */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-lg text-white flex items-center gap-2">
                  <span>⚽</span> Football & ISL
                </h3>
                <Link to="/news?sport=Football" className="text-xs font-bold text-emerald-400">
                  View All
                </Link>
              </div>
              <div className="space-y-3">
                {footballStories.map((fb) => (
                  <Link
                    key={fb.id}
                    to={`/news/${fb.slug}`}
                    className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-3 flex gap-4 transition-all"
                  >
                    <img
                      src={fb.imageUrl}
                      alt={fb.title}
                      className="w-24 h-20 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 flex flex-col justify-between">
                      <h4 className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                        {fb.title}
                      </h4>
                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>{fb.readTimeMinutes} min</span>
                        <span className="text-blue-400 font-semibold">Read →</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Kabaddi */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-lg text-white flex items-center gap-2">
                  <span>🤼</span> Pro Kabaddi & State Teams
                </h3>
                <Link to="/news?sport=Kabaddi" className="text-xs font-bold text-emerald-400">
                  View All
                </Link>
              </div>
              <div className="space-y-3">
                {kabaddiStories.map((kb) => (
                  <Link
                    key={kb.id}
                    to={`/news/${kb.slug}`}
                    className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-3 flex gap-4 transition-all"
                  >
                    <img
                      src={kb.imageUrl}
                      alt={kb.title}
                      className="w-24 h-20 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 flex flex-col justify-between">
                      <h4 className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                        {kb.title}
                      </h4>
                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>{kb.readTimeMinutes} min</span>
                        <span className="text-blue-400 font-semibold">Read →</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Academy Discovery & Free Trial Booking Engine */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-blue-950 via-slate-900 to-emerald-950 border border-slate-800 p-8 sm:p-12 shadow-2xl">
          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold mb-4 border border-emerald-500/30">
              <ShieldCheck className="w-4 h-4" />
              <span>SPORTS ACADEMY & TRIAL PORTAL</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
              Train with Tamil Nadu&apos;s Top Verified Sports Academies
            </h2>

            <p className="mt-3 text-slate-300 text-sm sm:text-base leading-relaxed">
              Find certified coaching programs, inspect turfs & facilities, and book a <span className="text-emerald-400 font-bold">100% Free Trial Session</span> before you enroll.
            </p>

            {/* Quick Search */}
            <form onSubmit={handleSearchAcademies} className="mt-8 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <select
                  value={selectedSport}
                  onChange={(e) => setSelectedSport(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white font-medium focus:outline-none focus:border-emerald-500"
                >
                  <option value="">All Sports (Cricket, Badminton, Football...)</option>
                  {DEFAULT_SPORTS.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-5">
                <select
                  value={selectedLocality}
                  onChange={(e) => setSelectedLocality(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white font-medium focus:outline-none focus:border-emerald-500"
                >
                  <option value="">All Chennai Localities (Anna Nagar, Adyar...)</option>
                  {CHENNAI_LOCALITIES.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20"
                >
                  Find & Book
                </button>
              </div>
            </form>

            {/* Featured Academy Chips */}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 font-semibold">Featured Centers:</span>
              {featuredAcademies.slice(0, 4).map((ac) => (
                <Link
                  key={ac.id}
                  to={`/academies/${ac.slug}`}
                  className="px-3 py-1 bg-slate-900/80 hover:bg-slate-800 border border-slate-800 rounded-lg text-xs text-slate-200 transition-colors"
                >
                  {ac.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
