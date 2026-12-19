import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { AcademyCard } from '../../components/ui/AcademyCard.js';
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

  // Local input state, debounced into the URL (300ms) below: previously every
  // keystroke wrote the URL and fired an API request.
  const [searchInput, setSearchInput] = useState(searchParam);
  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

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
    setSearchInput('');
  };

  useEffect(() => {
    if (searchInput === searchParam) return;
    const t = setTimeout(() => updateFilter('search', searchInput), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, searchParam]);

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

        {/* Sticky mobile search (desktop search lives in the toolbar below) */}
        <div className="sticky top-16 z-30 mb-4 md:hidden">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="search"
              aria-label="Search academies by name or sport"
              placeholder="Search academies, sports…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full min-h-[48px] bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl pl-10 pr-10 py-3 text-base text-white placeholder-slate-500 shadow-lg focus:outline-none focus:border-emerald-500"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="touch-target absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 mb-8 shadow-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-400">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filter & Discover Academies</span>
            </div>
            <div className="text-xs text-slate-400">
              Showing <strong className="text-white">{academies.length}</strong> of{' '}
              <strong className="text-emerald-400">{meta.total}</strong> verified centers
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            {/* Search Input */}
            <div className="hidden md:block md:col-span-4">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Search Name or Sport
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="e.g. Cricket, Silambam, Smash..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchInput('')}
                    className="touch-target absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Sport Filter */}
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Sport Category
              </label>
              <select
                value={sportParam}
                onChange={(e) => updateFilter('sport', e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">All Sports</option>
                <option value="GIRLS_SPORTS">Women & Girls Sports Batches</option>
                {DEFAULT_SPORTS.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            {/* Locality Filter */}
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Chennai Area
              </label>
              <select
                value={localityParam}
                onChange={(e) => updateFilter('locality', e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">All Chennai Localities</option>
                {CHENNAI_LOCALITIES.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            {/* Free Trial Toggle */}
            <div className="md:col-span-2">
              <button
                onClick={() => updateFilter('hasTrial', !hasTrialParam)}
                className={`w-full py-2.5 px-3 rounded-xl border text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                  hasTrialParam
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-emerald-500/50 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Free Trial Only
              </button>
            </div>
          </div>

          {/* Quick Sport Chips */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider shrink-0">Quick Sport:</span>
              {[
                { val: '', label: 'All' },
                { val: 'GIRLS_SPORTS', label: 'Girls Batches', pink: true },
                { val: 'Cricket', label: 'Cricket' },
                { val: 'Football', label: 'Football' },
                { val: 'Badminton', label: 'Badminton' },
                { val: 'Silambam', label: 'Silambam' },
                { val: 'Boxing', label: 'Boxing' },
                { val: 'Swimming', label: 'Swimming' },
                { val: 'Basketball', label: 'Basketball' },
                { val: 'Chess', label: 'Chess' },
              ].map((chip) => {
                const active = sportParam === chip.val;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => updateFilter('sport', chip.val)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
                      active
                        ? chip.pink
                          ? 'bg-pink-600 text-white border-pink-500 shadow-md'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md'
                        : chip.pink
                        ? 'bg-pink-950/40 text-pink-300 border-pink-700/40 hover:bg-pink-900/50'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Popular Chennai Areas */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider shrink-0">Top Areas:</span>
              {['Anna Nagar', 'Velachery', 'Adyar', 'T. Nagar', 'Besant Nagar', 'Mogappair'].map((area) => {
                const active = localityParam === area;
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => updateFilter('locality', active ? '' : area)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border flex items-center gap-1 ${
                      active
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <MapPin className="w-3 h-3" /> {area}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Filter Pills */}
          {(sportParam || localityParam || searchParam || hasTrialParam) && (
            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-semibold">Active:</span>

              {sportParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">
                  Sport: {sportParam === 'GIRLS_SPORTS' ? 'Girls Batches' : sportParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('sport', '')} />
                </span>
              )}

              {localityParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">
                  Area: {localityParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('locality', '')} />
                </span>
              )}

              {searchParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">
                  Search: {searchParam}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('search', '')} />
                </span>
              )}

              {hasTrialParam && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                  Free Trial
                  <X className="w-3 h-3 cursor-pointer" onClick={() => updateFilter('hasTrial', '')} />
                </span>
              )}

              <button
                onClick={clearAllFilters}
                className="text-xs font-bold text-red-400 hover:text-red-300 underline ml-2"
              >
                Reset All
              </button>
            </div>
          )}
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
              <AcademyCard key={academy.id} academy={academy} onBookTrial={(a) => setSelectedAcademyForTrial(a)} />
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

