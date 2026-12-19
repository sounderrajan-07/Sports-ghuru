import React, { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { CheckCircle2, Radio, RefreshCw, ShieldCheck, Trophy } from 'lucide-react';
import { MatchCard } from '../../components/ui/MatchCard.js';
import { EmptyState, ErrorState } from '../../components/ui/States.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { SportSelectorGrid } from '../../components/ui/SportSelectorGrid.js';
import { SearchBar } from '../../components/ui/SearchBar.js';
import { FilterDrawer } from '../../components/ui/FilterDrawer.js';
import { CardGridSkeleton } from '../../components/ui/Skeleton.js';
import { PaginationBar } from '../../components/ui/PaginationBar.js';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'LIVE', label: 'Live' },
  { id: 'SCHEDULED', label: 'Upcoming' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'ABANDONED', label: 'Abandoned' },
];

const PAGE_SIZE = 12;

export const LiveScoreCenterPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedSport, setSelectedSport] = useState<string>(() => searchParams.get('sport') || 'ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>(() => searchParams.get('status') || 'ALL');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [tournamentFilter, setTournamentFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    const sp = searchParams.get('sport');
    const st = searchParams.get('status');
    if (sp && sp !== selectedSport) setSelectedSport(sp);
    if (st && st !== selectedStatus) setSelectedStatus(st);
  }, [searchParams]);

  useEffect(() => {
    setPage(1);
    const t = setTimeout(() => setDebouncedSearch(search), search ? 250 : 0);
    return () => clearTimeout(t);
  }, [selectedSport, selectedStatus, verifiedOnly, dateFilter, categoryFilter, tournamentFilter, search]);

  const scoresQuery = useQuery({
    queryKey: ['scores-live', selectedSport, selectedStatus, debouncedSearch, dateFilter, tournamentFilter, categoryFilter, verifiedOnly],
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchInterval: 15_000,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedSport !== 'ALL') params.append('sport', selectedSport);
      if (selectedStatus !== 'ALL') params.append('status', selectedStatus);
      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
      if (dateFilter) params.append('date', dateFilter);
      if (tournamentFilter.trim()) params.append('tournament', tournamentFilter.trim());
      if (categoryFilter !== 'ALL') params.append('category', categoryFilter);
      if (verifiedOnly) params.append('verifiedOnly', 'true');

      const res = await api.get(`/scores/live?${params.toString()}`);
      const raw: any[] = res.data?.success ? res.data.data || [] : [];
      setLastUpdated(new Date());
      return Array.from(new Map(raw.map((item) => [item.id, item])).values());
    },
  });

  const summaryQuery = useQuery({
    queryKey: ['scores-summary'],
    staleTime: 30_000,
    queryFn: async () => {
      const res = await api.get('/scores/live');
      const raw: any[] = res.data?.success ? res.data.data || [] : [];
      return Array.from(new Map(raw.map((item) => [item.id, item])).values());
    },
  });

  const matches = scoresQuery.data || [];
  const loading = scoresQuery.isLoading && !scoresQuery.data;
  const isRefreshing = scoresQuery.isFetching;
  const error = scoresQuery.isError
    ? ((scoresQuery.error as any)?.response?.data?.error?.message || 'Unable to load live scores right now.')
    : null;
  const fetchScores = (_showLoading?: boolean) => {
    void scoresQuery.refetch();
    void summaryQuery.refetch();
  };

  const statsSummary = useMemo(() => {
    const source = summaryQuery.data || matches;
    const live = source.filter((m) => m.status === 'LIVE').length;
    const upcoming = source.filter((m) => ['SCHEDULED', 'UPCOMING', 'READY', 'SETUP'].includes(m.status)).length;
    const completed = source.filter((m) => m.status === 'COMPLETED' || m.status === 'VERIFIED').length;
    const verified = source.filter((m) => Boolean(m.isVerified)).length;
    return { live, upcoming, completed, verified };
  }, [summaryQuery.data, matches]);

  const activeFilterCount =
    (tournamentFilter.trim() ? 1 : 0) +
    (dateFilter ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (verifiedOnly ? 1 : 0);

  const resetAll = () => {
    setSelectedSport('ALL');
    setSelectedStatus('ALL');
    setSearch('');
    setDateFilter('');
    setTournamentFilter('');
    setCategoryFilter('ALL');
    setVerifiedOnly(false);
    setSearchParams({}, { replace: true });
  };

  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const paginatedMatches = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-safe-nav">
      <PageHeader
        kicker="MULTI-SPORT LIVE MATCH CENTER"
        kickerIcon={<Radio className="w-4 h-4 text-red-500" />}
        title="Live Scores, Fixtures & Results"
        subtitle="Real-time match telemetry, countdowns, and rule-verified scorecards across all 7 Sports Ghuru scoring sports."
        actions={
          <>
            <button
              type="button"
              onClick={() => fetchScores(true)}
              disabled={isRefreshing}
              className="touch-target inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/matches?create=match"
              className="touch-target inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-black text-slate-950"
            >
              <Trophy className="w-4 h-4" /> Host / Score Match
            </Link>
          </>
        }
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
        {/* Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Live Now', value: statsSummary.live, cls: 'text-red-400 border-red-500/30' },
            { label: 'Upcoming Fixtures', value: statsSummary.upcoming, cls: 'text-blue-300 border-blue-500/30' },
            { label: 'Completed', value: statsSummary.completed, cls: 'text-emerald-300 border-emerald-500/30' },
            { label: 'Official Verified', value: statsSummary.verified, cls: 'text-cyan-300 border-cyan-500/30' },
          ].map((tile) => (
            <div key={tile.label} className={`bg-brand-card border ${tile.cls} rounded-2xl px-4 py-3`}>
              <div className="text-xs font-bold text-slate-400 uppercase">{tile.label}</div>
              <div className="text-xl sm:text-2xl font-black text-white mt-0.5 tabular-nums">{tile.value}</div>
            </div>
          ))}
        </div>

        {/* Sport Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <SportSelectorGrid
              selectedSport={selectedSport}
              onSelect={(sp) => {
                setSelectedSport(sp);
                if (sp === 'ALL') searchParams.delete('sport');
                else searchParams.set('sport', sp);
                setSearchParams(searchParams, { replace: true });
              }}
              includeAll
            />
          </div>
          <button
            type="button"
            onClick={() => setSelectedSport(selectedSport === 'GIRLS_SPORTS' ? 'ALL' : 'GIRLS_SPORTS')}
            className={`touch-target px-3.5 py-2 rounded-xl text-xs font-black border shrink-0 transition-colors ${
              selectedSport === 'GIRLS_SPORTS'
                ? 'bg-pink-600 text-white border-pink-400'
                : 'bg-pink-950/35 text-pink-300 border-pink-700/40'
            }`}
          >
            👧 Women &amp; Girls
          </button>
        </div>

        {/* Search + Status Tabs + Mobile Filter Drawer */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search team name, tournament, or venue..."
              onSubmit={() => fetchScores(true)}
            />
            <FilterDrawer
              title="Filter Matches"
              activeCount={activeFilterCount}
              onReset={() => {
                setTournamentFilter('');
                setDateFilter('');
                setCategoryFilter('ALL');
                setVerifiedOnly(false);
              }}
            >
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1.5">Tournament / Event Name</label>
                  <input
                    type="text"
                    value={tournamentFilter}
                    onChange={(e) => setTournamentFilter(e.target.value)}
                    placeholder="e.g. TNCA, Super League, Corporate Cup..."
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1.5">Match Date</label>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1.5">Competition / Category</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="Open">Open / Senior</option>
                    <option value="Senior Club">Senior Club</option>
                    <option value="U-19">U-19 Youth</option>
                    <option value="U-16">U-16 Junior</option>
                    <option value="Women">Women / Girls</option>
                  </select>
                </div>

                <label className="touch-target flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className="font-bold text-slate-200 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> Official Verified Results Only
                  </span>
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => setVerifiedOnly(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>
              </div>
            </FilterDrawer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStatus(st.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                    selectedStatus === st.id
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                      : 'bg-brand-card text-slate-300 border-slate-800 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              {verifiedOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            <span className="text-xs text-slate-400 tabular-nums">
              {matches.length} match{matches.length === 1 ? '' : 'es'} • Synced {lastUpdated.toLocaleTimeString()}
            </span>
          </div>
        </div>

        {/* Matches Grid */}
        {loading ? (
          <CardGridSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => fetchScores(true)} />
        ) : paginatedMatches.length === 0 ? (
          <EmptyState
            title="No Matches Matched Your Filters"
            description="Try clearing your search, tournament, date, or category filters, or start a new match."
            action={
              <button
                type="button"
                onClick={resetAll}
                className="touch-target px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
              >
                Reset All Filters
              </button>
            }
          />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {paginatedMatches.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
            <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </section>
    </div>
  );
};
