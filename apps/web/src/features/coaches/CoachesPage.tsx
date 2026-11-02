import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { Search, Trophy, MapPin, Star, ShieldCheck, Award, Phone, Mail } from 'lucide-react';
import { DEFAULT_SPORTS, CHENNAI_LOCALITIES } from '@sports-ghuru/shared';

export const CoachesPage: React.FC = () => {
  const [coaches, setCoaches] = useState<any[]>([]);
  const [sport, setSport] = useState<string>('');
  const [locality, setLocality] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchCoaches = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport) params.set('sport', sport);
        if (locality) params.set('locality', locality);
        if (search) params.set('search', search);

        const res = await api.get(`/coaches?${params.toString()}`);
        if (res.data.success) {
          setCoaches(res.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load coaches', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCoaches();
  }, [sport, locality, search]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Badge variant="verified" className="mb-2">Verified Coaching Staff</Badge>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Certified Sports Coaches in Chennai</h1>
          <p className="text-sm text-slate-400 mt-1">
            Connect with certified NIS, AFC, BCCI, and BWF instructors for 1-on-1 private training and academy mentorship.
          </p>
        </div>

        {/* Filters */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              placeholder="Search coach by name or specialization..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white"
            />
          </div>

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

          <select
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
          >
            <option value="">All Localities</option>
            {CHENNAI_LOCALITIES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-900 animate-pulse" />
            ))}
          </div>
        ) : coaches.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            No coaches found matching criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coaches.map((c) => (
              <div
                key={c.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-blue-600/20 text-blue-400 font-black flex items-center justify-center text-lg">
                        {c.fullName.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-base">{c.fullName}</h3>
                        <p className="text-xs text-blue-400 font-semibold">{c.specialisation}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-xs font-bold text-amber-400 bg-slate-800 px-2 py-0.5 rounded-lg">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {c.rating}
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-3 mb-4">
                    {c.bio}
                  </p>

                  <div className="space-y-1.5 pt-3 border-t border-slate-800 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{c.sport} • {c.experienceYears} Years Experience</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-blue-400" />
                      <span>{c.locality}, {c.city}</span>
                    </div>
                  </div>

                  {c.qualifications?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {c.qualifications.map((q: string) => (
                        <span key={q} className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-300 border border-slate-700">
                          {q}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">1-on-1 Fee</span>
                    <span className="text-sm font-bold text-white">₹{c.hourlyRateInr}/hr</span>
                  </div>

                  <a
                    href={`tel:${c.contactPhone}`}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Contact Coach
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

