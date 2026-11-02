import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { Trophy, Calendar, MapPin, Users, ArrowRight, Sparkles } from 'lucide-react';
import { DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const TournamentsPage: React.FC = () => {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [sport, setSport] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchTournaments = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport) params.set('sport', sport);
        const res = await api.get(`/tournaments?${params.toString()}`);
        if (res.data.success) {
          setTournaments(res.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load tournaments', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTournaments();
  }, [sport]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Badge variant="verified" className="mb-2">Chennai Youth Tournaments</Badge>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Youth Sports Tournaments & Leagues</h1>
          <p className="text-sm text-slate-400 mt-1">
            Browse upcoming state-ranking tournaments, weekend leagues, and junior cups across Chennai.
          </p>
        </div>

        {/* Sport filter */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 max-w-sm">
          <select
            value={sport}
            onChange={(e) => setSport(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
          >
            <option value="">All Sports</option>
            {DEFAULT_SPORTS.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-900 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tournaments.map((t) => (
              <div
                key={t.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="sport">{t.sport}</Badge>
                    <span className="text-xs font-bold text-emerald-400">
                      {t.entryFeeInr === 0 ? 'FREE ENTRY' : `₹${t.entryFeeInr} Entry`}
                    </span>
                  </div>

                  <h3 className="font-bold text-lg text-white mb-2 hover:text-blue-400 transition-colors">
                    <Link to={`/tournaments/${t.slug}`}>{t.title}</Link>
                  </h3>

                  <p className="text-xs text-slate-400 mb-4">By <strong className="text-slate-300">{t.organizerName}</strong></p>

                  <div className="space-y-2 text-xs text-slate-300 mb-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>{t.startDate} to {t.endDate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate">{t.venue}</span>
                    </div>
                  </div>

                  {t.categories?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {t.categories.map((cat: string) => (
                        <span key={cat} className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">
                          {cat}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    {t.registeredCount} / {t.maxParticipants} Registered
                  </span>

                  <Link
                    to={`/tournaments/${t.slug}`}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1 shadow-sm"
                  >
                    View & Register
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

