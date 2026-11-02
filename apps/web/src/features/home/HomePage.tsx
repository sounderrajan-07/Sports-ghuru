import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import {
  Search,
  MapPin,
  Trophy,
  ShieldCheck,
  Calendar,
  Star,
  Users,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Flame,
  CheckCircle,
} from 'lucide-react';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedSport, setSelectedSport] = useState<string>('');
  const [selectedLocality, setSelectedLocality] = useState<string>('');
  const [featuredAcademies, setFeaturedAcademies] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [acRes, tourRes] = await Promise.all([
          api.get('/academies/featured'),
          api.get('/tournaments'),
        ]);

        if (acRes.data.success) {
          setFeaturedAcademies(acRes.data.data || []);
        }
        if (tourRes.data.success) {
          setTournaments(tourRes.data.data?.slice(0, 3) || []);
        }
      } catch (err) {
        console.error('Failed to load home data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedSport) params.set('sport', selectedSport);
    if (selectedLocality) params.set('locality', selectedLocality);
    navigate(`/academies?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-24 lg:pt-20 lg:pb-32 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/30 via-slate-950 to-slate-950 border-b border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Trust Pill */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/80 text-emerald-400 text-xs font-semibold mb-6 shadow-lg shadow-emerald-500/10">
            <ShieldCheck className="w-4 h-4" />
            <span>Chennai&apos;s #1 Verified Sports Academy Discovery Network</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
            Discover Your Game.{' '}
            <span className="bg-gradient-to-r from-blue-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
              Build Your Future.
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            Connect with verified sports academies, certified coaches, and youth tournaments across Chennai. Book verified free trial sessions before you enroll.
          </p>

          {/* Quick Search Card */}
          <div className="mt-10 max-w-4xl mx-auto bg-slate-900/90 p-3 sm:p-4 rounded-2xl border border-slate-800 shadow-2xl backdrop-blur-md">
            <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* Sport Selector */}
              <div className="sm:col-span-5 relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                </div>
                <select
                  value={selectedSport}
                  onChange={(e) => setSelectedSport(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 bg-slate-800/90 border border-slate-700 rounded-xl text-sm text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                >
                  <option value="">All Sports (Cricket, Football, Tennis...)</option>
                  {DEFAULT_SPORTS.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Locality Selector */}
              <div className="sm:col-span-4 relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <MapPin className="w-5 h-5 text-blue-400" />
                </div>
                <select
                  value={selectedLocality}
                  onChange={(e) => setSelectedLocality(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 bg-slate-800/90 border border-slate-700 rounded-xl text-sm text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                >
                  <option value="">All Chennai Localities</option>
                  {CHENNAI_LOCALITIES.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Submit */}
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full h-full py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 group"
                >
                  <Search className="w-4 h-4 group-hover:scale-110 transition-transform" />
                  Find Academies
                </button>
              </div>
            </form>
          </div>

          {/* Quick sport tag pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-300">Popular:</span>
            {['Cricket', 'Football', 'Badminton', 'Tennis', 'Swimming'].map((sp) => (
              <button
                key={sp}
                onClick={() => navigate(`/academies?sport=${encodeURIComponent(sp)}`)}
                className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 hover:border-slate-700 hover:text-white transition-colors"
              >
                {sp}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Popular Sports Categories */}
      <section className="py-20 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
            <div>
              <p className="text-xs uppercase font-bold tracking-widest text-emerald-400 mb-2">Explore Disciplines</p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Find Your Passion by Sport</h2>
            </div>
            <Link
              to="/academies"
              className="mt-4 sm:mt-0 text-sm font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 group"
            >
              Browse All Disciplines
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {DEFAULT_SPORTS.map((sport) => (
              <button
                key={sport.id}
                onClick={() => navigate(`/academies?sport=${encodeURIComponent(sport.name)}`)}
                className="group p-5 bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-blue-500/50 rounded-2xl text-center transition-all hover:-translate-y-1"
              >
                <div className="w-14 h-14 rounded-2xl bg-slate-800 group-hover:bg-blue-600/20 text-blue-400 group-hover:text-emerald-400 flex items-center justify-center mx-auto mb-3 transition-colors">
                  <Trophy className="w-7 h-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-200 group-hover:text-white">{sport.name}</h3>
                <span className="text-[11px] text-slate-300 mt-1 block">View Academies</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured Verified Academies */}
      <section className="py-20 bg-slate-900/50 border-y border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs uppercase font-bold tracking-widest text-emerald-400 mb-2">
                <Flame className="w-4 h-4" />
                Featured Programs
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Top Rated Academies in Chennai</h2>
            </div>
            <Link
              to="/academies"
              className="mt-4 sm:mt-0 text-sm font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 group"
            >
              Explore 15+ Academies
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredAcademies.map((academy) => (
              <div
                key={academy.id}
                className="group bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:border-slate-700 transition-all shadow-xl hover:-translate-y-1 flex flex-col"
              >
                {/* Academy Cover Photo */}
                <div className="relative h-48 w-full overflow-hidden bg-slate-800">
                  <img
                    src={academy.coverImageUrl}
                    alt={academy.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />

                  {/* Free trial tag */}
                  {academy.hasFreeTrial && (
                    <div className="absolute top-3 right-3 bg-emerald-500 text-slate-950 text-xs font-black px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      FREE TRIAL
                    </div>
                  )}

                  {/* Rating badge */}
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-slate-700 text-xs font-bold text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    <span>{academy.rating}</span>
                    <span className="text-slate-300">({academy.reviewCount})</span>
                  </div>
                </div>

                {/* Academy Info */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {academy.sports?.map((s: string) => (
                        <Badge key={s} variant="sport">{s}</Badge>
                      ))}
                      <Badge variant="verified">
                        <ShieldCheck className="w-3 h-3" />
                        Verified
                      </Badge>
                    </div>

                    <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors">
                      <Link to={`/academies/${academy.slug}`}>{academy.name}</Link>
                    </h3>

                    <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                      {academy.tagline || academy.description}
                    </p>

                    {/* Locations */}
                    <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate">
                        {academy.locations?.map((l: any) => l.locality).join(', ') || 'Chennai'}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] text-slate-300 uppercase block font-semibold">Monthly Training</span>
                      <span className="text-sm font-bold text-white">
                        ₹{academy.monthlyFeeMin?.toLocaleString() || '2,500'}/mo
                      </span>
                    </div>

                    <Link
                      to={`/academies/${academy.slug}`}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors shadow-sm"
                    >
                      View & Book Trial
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How Sports Ghuru Works */}
      <section className="py-24 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs uppercase font-bold tracking-widest text-emerald-400 mb-2">Effortless Journey</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white max-w-2xl mx-auto">
            How Sports Ghuru Works For Parents & Athletes
          </h2>

          <div className="mt-16 grid grid-cols-1 md:grid-cols-4 gap-8 text-left">
            {[
              {
                step: '01',
                title: 'Search & Compare',
                desc: 'Filter by sport, Chennai locality, fee range, and coaching qualifications with 100% verified credentials.',
              },
              {
                step: '02',
                title: 'Book a Free Trial',
                desc: 'Pick your preferred date and batch timing. No upfront fees or payment commitments required.',
              },
              {
                step: '03',
                title: 'Attend the Session',
                desc: 'Experience the training atmosphere, meet the NIS/BWF certified coaches, and evaluate facilities.',
              },
              {
                step: '04',
                title: 'Enrol With Confidence',
                desc: 'Join the academy with clear fee transparency, scheduled batches, and performance tracking.',
              },
            ].map((st) => (
              <div
                key={st.step}
                className="relative p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all group"
              >
                <div className="text-3xl font-black text-slate-800 group-hover:text-blue-500/40 transition-colors mb-4">
                  {st.step}
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{st.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Upcoming Tournaments Highlight */}
      {tournaments.length > 0 && (
        <section className="py-20 bg-slate-900/60 border-t border-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
              <div>
                <p className="text-xs uppercase font-bold tracking-widest text-emerald-400 mb-2">Compete & Excel</p>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Upcoming Youth Tournaments</h2>
              </div>
              <Link
                to="/tournaments"
                className="mt-4 sm:mt-0 text-sm font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 group"
              >
                View All Tournaments
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {tournaments.map((t) => (
                <div
                  key={t.id}
                  className="bg-slate-900 p-6 rounded-2xl border border-slate-800 hover:border-blue-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <Badge variant="sport">{t.sport}</Badge>
                      <span className="text-xs font-bold text-emerald-400">
                        {t.entryFeeInr === 0 ? 'FREE ENTRY' : `₹${t.entryFeeInr} Entry`}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white hover:text-blue-400 transition-colors">
                      <Link to={`/tournaments/${t.slug}`}>{t.title}</Link>
                    </h3>

                    <div className="mt-4 space-y-2 text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-blue-400" />
                        <span>{t.startDate} to {t.endDate}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-blue-400" />
                        <span className="truncate">{t.venue}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      {t.registeredCount} / {t.maxParticipants} Registered
                    </span>
                    <Link
                      to={`/tournaments/${t.slug}`}
                      className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
                    >
                      Register
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Academy Owner Partnership Callout */}
      <section className="py-20 bg-gradient-to-r from-blue-950 via-slate-900 to-emerald-950 border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <Badge variant="verified" className="mb-4">
            For Sports Academy & Turf Owners
          </Badge>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Grow Your Academy Enrolments in Chennai
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Reach thousands of sports-enthusiastic parents in Chennai. Manage trial enquiries, schedule training batches, and track student admissions in one intuitive dashboard.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/list-your-academy"
              className="w-full sm:w-auto px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 text-sm"
            >
              Register Your Academy Today
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-3.5 bg-slate-800/80 hover:bg-slate-800 text-white font-bold rounded-xl border border-slate-700 transition-all text-sm"
            >
              Sign In to Academy Dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

