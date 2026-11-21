import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import {
  Newspaper,
  Flame,
  Search,
  Calendar,
  Clock,
  Eye,
  ChevronRight,
  TrendingUp,
  Tag,
  Share2,
} from 'lucide-react';

const SPORTS_FILTERS = [
  { id: 'ALL', label: 'All Sports' },
  { id: 'GIRLS_SPORTS', label: '👧 Women & Girls Sports' },
  { id: 'Silambam', label: '🎋 Silambam (சிலம்பம்)' },
  { id: 'Boxing', label: '🥊 Boxing' },
  { id: 'Cricket', label: '🏏 Cricket & WPL' },
  { id: 'Football', label: '⚽ Football & IWL' },
  { id: 'Hockey', label: '🏒 Hockey' },
  { id: 'Kabaddi', label: '🤼 Kabaddi' },
  { id: 'Badminton', label: '🏸 Badminton' },
  { id: 'Chess', label: '♟️ Chess' },
  { id: 'Athletics', label: '🏃 Athletics' },
  { id: 'Basketball', label: '🏀 Basketball' },
  { id: 'Skating', label: '⛸️ Skating' },
];

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'BREAKING', label: '🔴 Breaking' },
  { id: 'GRASSROOTS', label: '🌴 Tamil Nadu Grassroots' },
  { id: 'TOURNAMENT', label: '🏆 Competitions' },
  { id: 'ACADEMY', label: '🎓 Academy & Youth' },
  { id: 'FEATURE', label: '⭐ Features' },
];

export const NewsListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSport = searchParams.get('sport') || 'ALL';
  const initialCategory = searchParams.get('category') || 'ALL';

  const [articles, setArticles] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedSport, setSelectedSport] = useState<string>(initialSport);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setSelectedSport(searchParams.get('sport') || 'ALL');
    setSelectedCategory(searchParams.get('category') || 'ALL');
  }, [searchParams]);

  useEffect(() => {
    const fetchNews = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedSport && selectedSport !== 'ALL') params.append('sport', selectedSport);
        if (selectedCategory && selectedCategory !== 'ALL') params.append('category', selectedCategory);
        if (searchQuery.trim()) params.append('search', searchQuery.trim());

        const [newsRes, trendRes] = await Promise.all([
          api.get(`/news?${params.toString()}`),
          api.get('/news/trending'),
        ]);

        if (newsRes.data.success) {
          setArticles(newsRes.data.data || []);
        }
        if (trendRes.data.success) {
          setTrending(trendRes.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load news', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNews();
  }, [selectedSport, selectedCategory, searchQuery]);

  const handleSportChange = (sportId: string) => {
    setSelectedSport(sportId);
    const newParams = new URLSearchParams(searchParams);
    if (sportId === 'ALL') {
      newParams.delete('sport');
    } else {
      newParams.set('sport', sportId);
    }
    setSearchParams(newParams);
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    const newParams = new URLSearchParams(searchParams);
    if (catId === 'ALL') {
      newParams.delete('category');
    } else {
      newParams.set('category', catId);
    }
    setSearchParams(newParams);
  };

  const featuredLead = articles.length > 0 ? articles[0] : null;
  const remainingArticles = articles.length > 0 ? articles.slice(1) : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* 1. Header Banner */}
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-widest mb-2">
                <Newspaper className="w-4 h-4" />
                <span>SPORTS GHURU NEWSROOM</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                Latest Sports News & Editorial
              </h1>
              <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
                Real-time scores, grassroots sports coverage, tournament analysis, and player breakthroughs across Tamil Nadu and global arenas.
              </p>
            </div>

            {/* Search Box */}
            <div className="relative w-full md:w-80 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search sports news, players..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Sport Filter Pills */}
          <div className="mt-8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
            {SPORTS_FILTERS.map((s) => (
              <button
                key={s.id}
                onClick={() => handleSportChange(s.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedSport === s.id
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Category Sub-Filters */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {CATEGORY_FILTERS.map((c) => (
              <button
                key={c.id}
                onClick={() => handleCategoryChange(c.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === c.id
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Main Content Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="space-y-6">
            <div className="h-80 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
              ))}
            </div>
          </div>
        ) : articles.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/50 rounded-2xl border border-slate-800">
            <Newspaper className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-300">No sports news articles found</h3>
            <p className="text-xs text-slate-500 mt-1">Try choosing another sport category or clearing the search filter.</p>
            <button
              onClick={() => {
                setSelectedSport('ALL');
                setSelectedCategory('ALL');
                setSearchQuery('');
                setSearchParams({});
              }}
              className="mt-4 px-4 py-2 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left 8 Cols: Featured Lead + Article List */}
            <div className="lg:col-span-8 space-y-8">
              {/* Featured Lead Headline Card */}
              {featuredLead && (
                <Link
                  to={`/news/${featuredLead.slug}`}
                  className="group block relative overflow-hidden rounded-3xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 transition-all shadow-xl hover:shadow-2xl hover:shadow-emerald-500/5"
                >
                  <div className="relative h-80 sm:h-96 w-full overflow-hidden">
                    <img
                      src={featuredLead.imageUrl}
                      alt={featuredLead.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />

                    {/* Badges on Top */}
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <span className="bg-emerald-500 text-slate-950 font-extrabold text-[11px] px-3 py-1 rounded-full uppercase tracking-wider">
                        {featuredLead.sport}
                      </span>
                      {featuredLead.isBreaking && (
                        <span className="bg-red-600 text-white font-extrabold text-[11px] px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1 animate-pulse">
                          <Flame className="w-3.5 h-3.5" /> BREAKING
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 -mt-20 relative z-10">
                    <div className="flex items-center gap-4 text-xs text-slate-400 mb-3">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-blue-400" />
                        {new Date(featuredLead.publishedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {featuredLead.readTimeMinutes} min read
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-slate-400" />
                        {featuredLead.viewsCount} views
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-black text-white group-hover:text-emerald-400 transition-colors leading-tight">
                      {featuredLead.title}
                    </h2>

                    <p className="mt-3 text-slate-300 text-sm sm:text-base line-clamp-3 leading-relaxed">
                      {featuredLead.summary}
                    </p>

                    <div className="mt-5 flex items-center justify-between pt-4 border-t border-slate-800">
                      <span className="text-xs font-semibold text-slate-400">
                        By <span className="text-white font-bold">{featuredLead.authorName}</span>
                      </span>
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        Read Full Story <ChevronRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {/* Remaining Articles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {remainingArticles.map((article) => (
                  <Link
                    key={article.id}
                    to={`/news/${article.slug}`}
                    className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-xl hover:shadow-blue-500/5"
                  >
                    <div>
                      <div className="relative h-48 w-full overflow-hidden">
                        <img
                          src={article.imageUrl}
                          alt={article.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur-md text-emerald-400 font-bold text-[10px] px-2.5 py-1 rounded-md uppercase">
                          {article.sport}
                        </span>
                      </div>

                      <div className="p-5">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-2">
                          <span>
                            {new Date(article.publishedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          <span>•</span>
                          <span>{article.readTimeMinutes} min read</span>
                        </div>

                        <h3 className="font-bold text-base text-white group-hover:text-emerald-400 transition-colors leading-snug line-clamp-2">
                          {article.title}
                        </h3>

                        <p className="mt-2 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {article.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-4 pt-2 flex items-center justify-between border-t border-slate-800/80 text-xs">
                      <span className="text-slate-400 text-[11px]">{article.authorName}</span>
                      <span className="text-blue-400 font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                        Read <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Right 4 Cols: Trending Sidebar & Grassroots Highlight */}
            <div className="lg:col-span-4 space-y-6">
              {/* Trending Stories Box */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center gap-2 mb-6">
                  <div className="p-2 bg-red-950/60 border border-red-800/50 rounded-lg text-red-400">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-white text-base">Trending In Sports</h3>
                    <p className="text-[11px] text-slate-400">Most discussed & read this week</p>
                  </div>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {trending.slice(0, 5).map((t, idx) => (
                    <Link
                      key={t.id}
                      to={`/news/${t.slug}`}
                      className="group py-4 first:pt-0 last:pb-0 flex items-start gap-4"
                    >
                      <span className="text-2xl font-black text-slate-700 group-hover:text-emerald-400 transition-colors shrink-0 w-6">
                        0{idx + 1}
                      </span>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-emerald-400 block mb-1">
                          {t.sport}
                        </span>
                        <h4 className="text-xs font-bold text-slate-200 group-hover:text-white transition-colors leading-snug line-clamp-2">
                          {t.title}
                        </h4>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400">
                          <span>{t.viewsCount} reads</span>
                          <span>•</span>
                          <span>{t.readTimeMinutes} min</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Tamil Nadu Grassroots Spotlight Banner */}
              <div className="bg-gradient-to-br from-blue-950 via-slate-900 to-emerald-950 border border-blue-900/50 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl" />
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 bg-emerald-400/20 text-emerald-300 rounded-full inline-block mb-3">
                  Grassroots Focus
                </span>
                <h4 className="text-lg font-black text-white leading-tight mb-2">
                  Tamil Nadu State Youth & District Sports
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Follow local district trials, TNCA leagues, and rural sports hero stories shaping the future of Indian athletics.
                </p>
                <Link
                  to="/news?category=GRASSROOTS"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-500/20"
                >
                  Explore TN Grassroots Stories <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Academy Trial Callout */}
              <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6">
                <h4 className="text-sm font-bold text-white mb-2">Are You an Aspiring Athlete?</h4>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">
                  Find verified training academies in your city and book a 100% free trial session with certified coaches.
                </p>
                <Link
                  to="/academies"
                  className="block text-center text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 py-2.5 rounded-xl transition-colors"
                >
                  Find Academies & Book Free Trial
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

