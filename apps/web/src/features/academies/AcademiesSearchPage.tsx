import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { TrialRequestModal } from '../trials/TrialRequestModal.js';
import {
  Search,
  MapPin,
  Trophy,
  ShieldCheck,
  Star,
  Sparkles,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const AcademiesSearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [academies, setAcademies] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [meta, setMeta] = useState<any>({ total: 0, page: 1, pages: 1 });

  // Filter states
  const sportParam = searchParams.get('sport') || '';
  const localityParam = searchParams.get('locality') || '';
  const searchParam = searchParams.get('search') || '';
  const hasTrialParam = searchParams.get('hasTrial') === 'true';
  const pageParam = parseInt(searchParams.get('page') || '1', 10);

  // Booking Modal State
  const [selectedAcademyForTrial, setSelectedAcademyForTrial] = useState<any | null>(null);

  useEffect(() => {
    const fetchAcademies = async () => {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams();
        if (sportParam) queryParams.set('sport', sportParam);
        if (localityParam) queryParams.set('locality', localityParam);
        if (searchParam) queryParams.set('search', searchParam);
        if (hasTrialParam) queryParams.set('hasTrial', 'true');
        queryParams.set('page', pageParam.toString());
        queryParams.set('limit', '9');

        const res = await api.get(`/academies?${queryParams.toString()}`);
        if (res.data.success) {
          setAcademies(res.data.data || []);
          setMeta(res.data.meta || { total: 0, page: 1, pages: 1 });
        }
      } catch (err) {
        console.error('Failed to fetch academies', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAcademies();
  }, [sportParam, localityParam, searchParam, hasTrialParam, pageParam]);

  const updateFilter = (key: string, value: string | boolean) => {
    const next = new URLSearchParams(searchParams);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value.toString());
    }
    next.set('page', '1'); // Reset to page 1 on filter change
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Breadcrumb & Title */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-slate-300 mb-2">
            <Link to="/" className="hover:text-slate-100">Home</Link>
            <span>/</span>
            <span className="text-emerald-400 font-semibold">Academies in Chennai</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Sports Academies in Chennai
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Discover verified coaching centers, filter by locality or sport, and request free trial sessions.
          </p>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-300 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Search academy by name or sport..."
                value={searchParam}
                onChange={(e) => updateFilter('search', e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Sport Filter */}
            <div className="md:col-span-3">
              <select
                value={sportParam}
                onChange={(e) => updateFilter('sport', e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Sports</option>
                <option value="GIRLS_SPORTS">👧 Women & Girls Sports Batches</option>
                {DEFAULT_SPORTS.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            {/* Locality Filter */}
            <div className="md:col-span-3">
              <select
                value={localityParam}
                onChange={(e) => updateFilter('locality', e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Chennai Localities</option>
                {CHENNAI_LOCALITIES.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            {/* Free Trial Toggle */}
            <div className="md:col-span-2 flex items-center justify-between sm:justify-end gap-2">
              <button
                onClick={() => updateFilter('hasTrial', !hasTrialParam)}
                className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  hasTrialParam
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Free Trial Only
              </button>
            </div>
          </div>

          {/* Active Filter Pills */}
          {(sportParam || localityParam || searchParam || hasTrialParam) && (
            <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-300 font-semibold">Active Filters:</span>

              {sportParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Sport: {sportParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('sport', '')} />
                </span>
              )}

              {localityParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Area: {localityParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('locality', '')} />
                </span>
              )}

              {searchParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Search: {searchParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('search', '')} />
                </span>
              )}

              {hasTrialParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Free Trial
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('hasTrial', '')} />
                </span>
              )}

              <button
                onClick={clearAllFilters}
                className="text-xs font-semibold text-slate-300 hover:text-red-400 underline ml-2"
              >
                Clear All
              </button>
            </div>
          )}
        </div>

        {/* Results Count Summary */}
        <div className="flex items-center justify-between mb-6 text-xs text-slate-300">
          <span>
            Showing <strong className="text-white">{academies.length}</strong> of{' '}
            <strong className="text-white">{meta.total}</strong> verified academies in Chennai
          </span>
        </div>

        {/* Academies Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-96 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : academies.length === 0 ? (
          <div className="py-20 text-center bg-slate-900/50 rounded-2xl border border-slate-800 p-8">
            <Trophy className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white">No academies found matching your search</h3>
            <p className="text-xs text-slate-300 mt-1 max-w-sm mx-auto">
              Try removing some filters or selecting another Chennai locality to discover more options.
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {academies.map((academy) => (
              <div
                key={academy.id}
                className="group bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:border-slate-700 transition-all shadow-xl hover:-translate-y-1 flex flex-col justify-between"
              >
                <div>
                  {/* Photo Banner */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-800">
                    <img
                      src={academy.coverImageUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80'}
                      alt={academy.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />

                    {/* Free Trial Badge */}
                    {academy.hasFreeTrial && (
                      <div className="absolute top-3 right-3 bg-emerald-500 text-slate-950 text-xs font-black px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        FREE TRIAL
                      </div>
                    )}

                    {/* Rating */}
                    <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-700 text-xs font-bold text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{academy.rating}</span>
                      <span className="text-slate-300">({academy.reviewCount})</span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5">
                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {academy.sports?.map((s: string) => (
                        <Badge key={s} variant="sport">{s}</Badge>
                      ))}
                      <Badge variant="verified">
                        <ShieldCheck className="w-3 h-3" />
                        Verified
                      </Badge>
                      {(academy.name?.toLowerCase().includes('girls') ||
                        academy.name?.toLowerCase().includes('veera mangai') ||
                        academy.description?.toLowerCase().includes('girl') ||
                        academy.facilities?.some((f: string) => f.toLowerCase().includes('girl'))) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/40">
                          👧 Girls Batches
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                      <Link to={`/academies/${academy.slug}`}>{academy.name}</Link>
                    </h3>

                    <p className="text-xs text-slate-300 mt-2 line-clamp-2 leading-relaxed">
                      {academy.tagline || academy.description}
                    </p>

                    {/* Branches */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate">
                        {academy.locations?.map((l: any) => l.locality).join(', ') || 'Chennai'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="p-5 pt-0">
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] text-slate-300 uppercase block font-semibold">From</span>
                      <span className="text-sm font-bold text-white">
                        ₹{academy.monthlyFeeMin?.toLocaleString() || '2,000'}/mo
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/academies/${academy.slug}`}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
                      >
                        Details
                      </Link>

                      <button
                        onClick={() => setSelectedAcademyForTrial(academy)}
                        className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl transition-colors shadow-sm"
                      >
                        Book Trial
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {meta.pages > 1 && (
          <div className="mt-12 flex items-center justify-center gap-2">
            <button
              disabled={pageParam <= 1}
              onClick={() => updateFilter('page', (pageParam - 1).toString())}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="px-4 py-2 text-xs font-bold text-slate-300">
              Page {pageParam} of {meta.pages}
            </span>
            <button
              disabled={pageParam >= meta.pages}
              onClick={() => updateFilter('page', (pageParam + 1).toString())}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Trial Request Modal */}
      {selectedAcademyForTrial && (
        <TrialRequestModal
          isOpen={!!selectedAcademyForTrial}
          onClose={() => setSelectedAcademyForTrial(null)}
          academyId={selectedAcademyForTrial.id}
          academyName={selectedAcademyForTrial.name}
          sports={selectedAcademyForTrial.sports || ['Cricket']}
        />
      )}
    </div>
  );
};

