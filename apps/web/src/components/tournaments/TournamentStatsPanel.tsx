import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, RefreshCw, Table2, TrendingUp } from 'lucide-react';
import { api } from '../../lib/api.js';
import { getTournamentSportConfig } from '@sports-ghuru/shared';
import {
  FormField,
  QuietActionButton,
  RescueCard,
  SelectField,
  SwitchToggle,
} from '../ui/RescuePrimitives.js';
import { EmptyState, LoadingState } from '../ui/States.js';

interface Props {
  tournamentId: string;
  sport: string;
  stages?: any[];
  teams?: any[];
  language?: 'en' | 'ta';
  canRebuild?: boolean;
}

export const TournamentStatsPanel: React.FC<Props> = ({
  tournamentId,
  sport,
  stages = [],
  teams = [],
  language = 'en',
  canRebuild = false,
}) => {
  const cfg = getTournamentSportConfig(sport);
  const [stageKey, setStageKey] = useState<string>('OVERALL');
  const [teamName, setTeamName] = useState<string>('ALL');
  const [metricKey, setMetricKey] = useState<string>(cfg.statsDefinitions[0]?.key || 'mvpCount');
  const [includeUnqualified, setIncludeUnqualified] = useState<boolean>(true);
  const [showFullTableMobile, setShowFullTableMobile] = useState<boolean>(false);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rebuilding, setRebuilding] = useState<boolean>(false);

  useEffect(() => {
    setMetricKey(cfg.statsDefinitions[0]?.key || 'mvpCount');
  }, [sport]);

  const loadStats = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        stageKey,
        teamName,
        metricKey,
        includeUnqualified: String(includeUnqualified),
      });
      const res = await api.get(`/tournament-os/${tournamentId}/stats?${qs.toString()}`);
      if (res.data?.success) setData(res.data.data);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, [tournamentId, stageKey, teamName, metricKey, includeUnqualified]);

  const metrics: any[] = data?.availableMetrics || cfg.statsDefinitions;
  const activeMetric = data?.metric || metrics.find((m) => m.key === metricKey) || metrics[0];
  const leaders: any[] = data?.leaders || [];
  const shortlist: any[] = data?.mvpShortlist || [];

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="sg-title-section flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#047857]" />
            {cfg.sport} Leaderboards
          </h3>
          <p className="sg-helper">Auto-calculated from verified match events.</p>
        </div>

        {canRebuild && (
          <QuietActionButton
            type="button"
            disabled={rebuilding}
            onClick={async () => {
              setRebuilding(true);
              try {
                await api.post(`/tournament-os/${tournamentId}/stats/rebuild`, {});
                await loadStats();
              } finally {
                setRebuilding(false);
              }
            }}
          >
            <RefreshCw className={`w-4 h-4 ${rebuilding ? 'animate-spin' : ''}`} />
            <span>{rebuilding ? 'Rebuilding...' : 'Rebuild'}</span>
          </QuietActionButton>
        )}
      </div>

      {/* Horizontal Scroll Category Chips (One Row, Quiet) */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Stat categories"
      >
        {metrics.map((m) => {
          const active = metricKey === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMetricKey(m.key)}
              className={`min-h-[44px] px-3.5 rounded-xl text-[14px] font-bold whitespace-nowrap shrink-0 transition ${
                active
                  ? 'bg-[#047857] text-white'
                  : 'bg-transparent hover:bg-slate-500/10'
              }`}
              style={!active ? { color: 'var(--muted)' } : undefined}
            >
              {language === 'ta' ? m.labelTa : m.label}
              {m.featuredBadge ? ` · ${m.featuredBadge}` : ''}
            </button>
          );
        })}
      </div>

      {/* Clean Stage & Team Filters */}
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Stage">
          <SelectField value={stageKey} onChange={(e) => setStageKey(e.target.value)}>
            <option value="OVERALL">All Stages</option>
            {stages.map((s) => (
              <option key={s.id || s.stageKey} value={s.stageKey}>
                {s.name}
              </option>
            ))}
          </SelectField>
        </FormField>

        <FormField label="Team">
          <SelectField value={teamName} onChange={(e) => setTeamName(e.target.value)}>
            <option value="ALL">All Teams</option>
            {teams.map((tm) => (
              <option key={tm.id || tm.nameEn} value={tm.nameEn}>
                {tm.nameEn}
              </option>
            ))}
          </SelectField>
        </FormField>
      </div>

      {activeMetric?.qualificationLabel && (
        <SwitchToggle
          label={`Qualified players only (${activeMetric.qualificationLabel})`}
          checked={!includeUnqualified}
          onChange={(checked) => setIncludeUnqualified(!checked)}
        />
      )}

      {/* Ranked Leaderboard List (Mobile) + Full Table (Desktop / Expandable on Mobile) */}
      {loading ? (
        <LoadingState label="Loading tournament statistics..." />
      ) : leaders.length === 0 ? (
        <EmptyState
          title="No stats recorded yet"
          description="Player stats update live automatically as matches are scored."
        />
      ) : (
        <div className="space-y-4">
          {/* Mobile Ranked List */}
          {!showFullTableMobile && (
            <RescueCard className="sm:hidden">
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {leaders.map((row, idx) => (
                  <div
                    key={row.id || `${row.teamName}-${row.playerName}`}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 text-center text-[15px] font-black tabular-nums shrink-0 ${
                          idx === 0 ? 'text-[#047857] dark:text-emerald-400' : ''
                        }`}
                        style={idx > 0 ? { color: 'var(--muted)' } : undefined}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[16px] font-bold truncate">
                          {row.athleteSlug ? (
                            <Link
                              to={`/athletes/${row.athleteSlug}`}
                              className="hover:underline text-[#047857] dark:text-emerald-400"
                            >
                              {row.playerName}
                            </Link>
                          ) : (
                            row.playerName
                          )}
                        </div>
                        <p className="sg-helper truncate">
                          {row.teamName} · {row.matchesPlayed}M
                          {row.mvpCount > 0 ? ` · ${row.mvpCount} MVP` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[24px] font-black tabular-nums leading-none">
                        {row.metricValue}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </RescueCard>
          )}

          {/* Toggle on Mobile to reveal Full Table */}
          <div className="sm:hidden">
            <QuietActionButton
              type="button"
              onClick={() => setShowFullTableMobile((v) => !v)}
            >
              <Table2 className="w-4 h-4 text-[#047857]" />
              <span>{showFullTableMobile ? 'Show ranked list' : 'View full table'}</span>
            </QuietActionButton>
          </div>

          {/* Full Table (Desktop always; Mobile only behind "View full table") */}
          <div className={showFullTableMobile ? 'block' : 'hidden sm:block'}>
            <RescueCard className="overflow-x-auto p-0 sm:p-0">
              <table className="w-full text-left text-[14px]">
                <thead
                  className="text-[12px] font-bold uppercase tracking-wider border-b"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Player</th>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-3 py-3">M</th>
                    <th className="px-3 py-3">MVP</th>
                    <th className="px-4 py-3 text-right">{activeMetric?.label || 'Stat'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {leaders.map((row, idx) => (
                    <tr key={row.id || `${row.teamName}-${row.playerName}`}>
                      <td className="px-4 py-3 font-black tabular-nums">{idx + 1}</td>
                      <td className="px-4 py-3 font-bold">
                        {row.athleteSlug ? (
                          <Link
                            to={`/athletes/${row.athleteSlug}`}
                            className="text-[#047857] dark:text-emerald-400 hover:underline"
                          >
                            {row.playerName}
                          </Link>
                        ) : (
                          row.playerName
                        )}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>
                        {row.teamName}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{row.matchesPlayed}</td>
                      <td className="px-3 py-3 tabular-nums">{row.mvpCount}</td>
                      <td className="px-4 py-3 text-right font-black text-[16px] tabular-nums">
                        {row.metricValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </RescueCard>
          </div>
        </div>
      )}

      {/* MVP Shortlist */}
      {shortlist.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="sg-title-section flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500" /> Player of the Tournament Shortlist
          </h4>
          <RescueCard>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {shortlist.slice(0, 3).map((pl, idx) => (
                <div
                  key={`${pl.teamName}-${pl.playerName}`}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold truncate">
                      #{idx + 1}{' '}
                      {pl.athleteSlug ? (
                        <Link
                          to={`/athletes/${pl.athleteSlug}`}
                          className="text-[#047857] dark:text-emerald-400 hover:underline"
                        >
                          {pl.playerName}
                        </Link>
                      ) : (
                        pl.playerName
                      )}
                    </div>
                    <p className="sg-helper truncate">
                      {pl.teamName} · {pl.mvpCount} MVP(s)
                    </p>
                  </div>
                  <span className="text-[18px] font-black text-amber-500 tabular-nums shrink-0">
                    {Math.round(pl.stats?.mvpPoints || 0)} pts
                  </span>
                </div>
              ))}
            </div>
          </RescueCard>
        </div>
      )}
    </div>
  );
};
