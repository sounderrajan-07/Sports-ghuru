import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import {
  Radio,
  RefreshCw,
  Trophy,
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  Flame,
  Activity,
  CheckCircle2,
} from 'lucide-react';

const SPORTS_TABS = [
  { id: 'ALL', label: 'All Matches' },
  { id: 'GIRLS_SPORTS', label: '👧 Women & Girls Sports' },
  { id: 'Cricket', label: '🏏 Cricket & WPL' },
  { id: 'Football', label: '⚽ Football & IWL' },
  { id: 'Silambam', label: '🎋 Silambam (சிலம்பம்)' },
  { id: 'Hockey', label: '🏒 Hockey' },
  { id: 'Kabaddi', label: '🤼 Kabaddi' },
  { id: 'Badminton', label: '🏸 Badminton' },
];

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All Matches' },
  { id: 'LIVE', label: '🔴 Live Now' },
  { id: 'SCHEDULED', label: '⏳ Upcoming' },
  { id: 'COMPLETED', label: '✅ Finished' },
];

export const LiveScoreCenterPage: React.FC = () => {
  const [matches, setMatches] = useState<any[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchScores = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setIsRefreshing(true);
    try {
      const params = new URLSearchParams();
      if (selectedSport !== 'ALL') params.append('sport', selectedSport);
      if (selectedStatus !== 'ALL') params.append('status', selectedStatus);

      const res = await api.get(`/scores/live?${params.toString()}`);
      if (res.data.success) {
        setMatches(res.data.data || []);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error('Error fetching live scores', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchScores();
    const timer = setInterval(() => {
      fetchScores(false);
    }, 15000); // Auto-refresh every 15s
    return () => clearInterval(timer);
  }, [selectedSport, selectedStatus]);

  const liveCount = matches.filter((m) => m.status === 'LIVE').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* 1. Header Hero */}
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-widest mb-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                </span>
                <Radio className="w-4 h-4 text-red-500" />
                <span>SPORTS GHURU LIVE MATCH CENTER</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                Live Sports Scores & Real-Time Matchboard
              </h1>
              <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
                Instant ball-by-ball updates, point tables, fixtures, and post-match breakdowns for Cricket, Football, Kabaddi, Badminton, and District leagues.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => fetchScores(true)}
                disabled={isRefreshing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 transition-all shadow-md active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
                Refresh
              </button>
              <Link
                to="/matches"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-black text-slate-950 transition-all shadow-lg shadow-emerald-500/20"
              >
                <Trophy className="w-3.5 h-3.5" /> Interactive Scorecards
              </Link>
              <div className="text-[11px] text-slate-400 hidden sm:block">
                Updated: <span className="text-slate-200 font-semibold">{lastUpdated.toLocaleTimeString()}</span>
              </div>
            </div>
          </div>

          {/* Sport Tabs */}
          <div className="mt-8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
            {SPORTS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedSport(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedSport === tab.id
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Status Sub-Filters */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStatus(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedStatus === s.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Matches Container */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-48 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-slate-800">
            <Radio className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-300">No matches found for this filter</h3>
            <p className="text-xs text-slate-500 mt-1">Try switching sport categories or selecting &quot;All Matches&quot;.</p>
            <button
              onClick={() => {
                setSelectedSport('ALL');
                setSelectedStatus('ALL');
              }}
              className="mt-4 px-4 py-2 bg-blue-600 text-white font-bold rounded-xl text-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {matches.map((m) => {
              const isLive = m.status === 'LIVE';
              const isFinished = m.status === 'COMPLETED';

              return (
                <div
                  key={m.id}
                  className={`relative rounded-3xl bg-slate-900 border p-6 transition-all hover:shadow-2xl flex flex-col justify-between ${
                    isLive
                      ? 'border-red-500/50 shadow-lg shadow-red-500/5'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Top Bar: Tournament & Status */}
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                          {m.sport}
                        </span>
                        {(m.tournamentName?.toLowerCase().includes('women') ||
                          m.tournamentName?.toLowerCase().includes('wpl') ||
                          m.tournamentName?.toLowerCase().includes('iwl') ||
                          m.tournamentName?.toLowerCase().includes('girls') ||
                          m.team1Name?.toLowerCase().includes('women')) && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/40">
                            👧 Women's
                          </span>
                        )}
                        <span className="text-xs font-bold text-slate-300 truncate max-w-[220px]">
                          {m.tournamentName}
                        </span>
                      </div>

                      {isLive ? (
                        <span className="flex items-center gap-1.5 bg-red-600 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-full animate-pulse shadow-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          LIVE
                        </span>
                      ) : isFinished ? (
                        <span className="flex items-center gap-1 bg-slate-800 text-emerald-400 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full border border-emerald-900/40">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          FINISHED
                        </span>
                      ) : (
                        <span className="bg-slate-800 text-amber-400 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full border border-amber-900/40">
                          UPCOMING
                        </span>
                      )}
                    </div>

                    {/* Teams & Scores Row */}
                    <div className="space-y-3.5 my-5">
                      {/* Team 1 */}
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-black text-xs text-white">
                            {m.team1Name.slice(0, 3).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-sm sm:text-base text-white block">
                              {m.team1Name}
                            </span>
                            <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                              Home
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-lg sm:text-2xl font-black text-emerald-400 tabular-nums">
                            {m.team1Score || '-'}
                          </span>
                        </div>
                      </div>

                      {/* Team 2 */}
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-black text-xs text-white">
                            {m.team2Name.slice(0, 3).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-sm sm:text-base text-white block">
                              {m.team2Name}
                            </span>
                            <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                              Away
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-lg sm:text-2xl font-black text-amber-400 tabular-nums">
                            {m.team2Score || '-'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Match Commentary / Status Detail */}
                    <div className="p-3.5 rounded-xl bg-blue-950/20 border border-blue-900/30 text-xs font-semibold text-blue-200">
                      <div className="flex items-center gap-1.5 mb-1 text-[11px] text-blue-400 uppercase font-bold tracking-wider">
                        <Activity className="w-3.5 h-3.5" /> Match Status
                      </div>
                      <p className="leading-snug">{m.statusDetail}</p>
                    </div>
                  </div>

                  {/* Venue & Footer */}
                  <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                    <div className="flex items-center gap-1.5 truncate max-w-[260px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{m.venue}</span>
                    </div>

                    <Link
                      to="/news"
                      className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5 shrink-0"
                    >
                      Match News <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Banner: Grassroots & Academy Info */}
        <div className="mt-12 bg-gradient-to-r from-blue-950 via-slate-900 to-slate-900 border border-blue-900/50 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 tracking-wider">
              Compete & Excel
            </span>
            <h3 className="text-xl font-black text-white mt-2">
              Want to see your local club or school tournament scores live on Sports Ghuru?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Sports Ghuru partners with school boards, district associations, and private academies to stream live scoreboards and broadcast youth sports achievements.
            </p>
          </div>
          <Link
            to="/events"
            className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs shrink-0 text-center transition-all shadow-lg shadow-emerald-500/20"
          >
            Explore Competitions & Events
          </Link>
        </div>
      </section>
    </div>
  );
};

