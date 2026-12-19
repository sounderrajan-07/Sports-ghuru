import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Columns, Crown, List, Trophy, X } from 'lucide-react';
import { draftTamilText } from '@sports-ghuru/shared';
import {
  MatchStatus,
} from '../ui/MatchStatus.js';
import { QuietActionButton, RescueCard } from '../ui/RescuePrimitives.js';
import { EmptyState } from '../ui/States.js';

interface Props {
  tournament: any;
  fixtures: any[];
  teams?: any[];
  standings?: any[];
  language?: 'en' | 'ta';
}

const ROUND_ORDER_PRIORITY: Array<{ match: string; order: number }> = [
  { match: 'league', order: 1 },
  { match: 'group', order: 1 },
  { match: 'eliminator', order: 2 },
  { match: 'round 1', order: 2 },
  { match: 'pre-quarter', order: 3 },
  { match: 'quarter', order: 4 },
  { match: 'semi', order: 5 },
  { match: 'final', order: 6 },
];

function getRoundPriority(roundName: string): number {
  const low = String(roundName || '').toLowerCase();
  if (low.includes('semi')) return 5;
  if (low.includes('quarter') && !low.includes('pre')) return 4;
  if (low.includes('pre-quarter')) return 3;
  if (low.includes('final')) return 6;
  const hit = ROUND_ORDER_PRIORITY.find((r) => low.includes(r.match));
  return hit ? hit.order : 2;
}

export const RoadToFinaleBracket: React.FC<Props> = ({
  tournament,
  fixtures = [],
  teams = [],
  standings = [],
  language = 'en',
}) => {
  // Mobile list-first; horizontal bracket columns on tablet/desktop or behind "View bracket"
  const [viewMode, setViewMode] = useState<'list' | 'bracket'>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'bracket' : 'list'
  );
  const [highlightedTeam, setHighlightedTeam] = useState<string | null>(null);

  const teamMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const tm of teams) {
      if (tm.nameEn) map.set(tm.nameEn.trim().toLowerCase(), tm);
      if (tm.id) map.set(tm.id, tm);
    }
    return map;
  }, [teams]);

  const roundColumns = useMemo(() => {
    const groups = new Map<string, any[]>();
    const sorted = [...fixtures].sort((a, b) => {
      const pDiff = getRoundPriority(a.roundName) - getRoundPriority(b.roundName);
      if (pDiff !== 0) return pDiff;
      return (a.matchNumber || 0) - (b.matchNumber || 0);
    });
    for (const fx of sorted) {
      const key = fx.roundName || 'Round';
      const arr = groups.get(key) || [];
      arr.push(fx);
      groups.set(key, arr);
    }
    return Array.from(groups.entries()).map(([roundName, matches]) => ({
      roundName,
      matches,
    }));
  }, [fixtures]);

  const championFixture = useMemo(
    () =>
      fixtures.find(
        (f) =>
          String(f.roundName || '').toLowerCase() === 'final' &&
          f.status === 'COMPLETED' &&
          f.winnerName
      ) || null,
    [fixtures]
  );

  const groupedStandings = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const s of standings) {
      const grp = s.groupName || 'Table';
      const arr = map.get(grp) || [];
      arr.push(s);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [standings]);

  const isHighlightedMatch = (fx: any) => {
    if (!highlightedTeam) return true;
    const target = highlightedTeam.toLowerCase();
    return (
      String(fx.team1Name || '').toLowerCase() === target ||
      String(fx.team2Name || '').toLowerCase() === target ||
      String(fx.winnerName || '').toLowerCase() === target
    );
  };

  const renderTeamRow = (
    name: string,
    teamId: string | null | undefined,
    score: string | null | undefined,
    isWinner: boolean,
    isCommittee?: boolean
  ) => {
    const tm =
      (teamId && teamMap.get(teamId)) ||
      teamMap.get(String(name || '').trim().toLowerCase());
    const canSelect = name && !['BYE', 'TBD'].includes(name) && !name.startsWith('Winner ');
    const display = language === 'ta' && tm?.nameTa ? tm.nameTa : name;
    const initials = String(name || 'SG')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');
    const selected =
      highlightedTeam && highlightedTeam.toLowerCase() === String(name || '').toLowerCase();

    return (
      <button
        type="button"
        disabled={!canSelect}
        onClick={() => canSelect && setHighlightedTeam((prev) => (prev === name ? null : name))}
        className={`w-full min-h-[44px] py-2 px-2 rounded-xl flex items-center justify-between gap-2 text-left transition ${
          isWinner || selected ? 'bg-[#047857]/12' : 'hover:bg-slate-500/8'
        } ${!canSelect ? 'opacity-65 cursor-default' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {tm?.logoUrl ? (
            <img
              src={tm.logoUrl}
              alt={name}
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
          ) : (
            <span
              className="w-7 h-7 rounded-lg text-[11px] font-black text-white flex items-center justify-center shrink-0"
              style={{
                backgroundColor: tm?.jerseyColor || (isWinner ? '#047857' : '#475569'),
              }}
            >
              {initials || '•'}
            </span>
          )}
          <span
            className={`text-[15px] truncate ${
              isWinner ? 'font-extrabold text-[#047857] dark:text-emerald-400' : 'font-semibold'
            }`}
            style={!isWinner ? { color: 'var(--ink)' } : undefined}
          >
            {display}
            {isCommittee ? ' · Committee' : ''}
          </span>
        </div>
        <span
          className={`text-[16px] font-black tabular-nums shrink-0 ${
            isWinner ? 'text-[#047857] dark:text-emerald-400' : ''
          }`}
          style={!isWinner ? { color: 'var(--ink)' } : undefined}
        >
          {score || (isWinner ? '✓' : '—')}
        </span>
      </button>
    );
  };

  if (fixtures.length === 0) {
    return (
      <EmptyState
        title="Road to Finale Bracket Pending"
        description="Fixtures and the elimination path will appear here as soon as the organiser draws teams."
      />
    );
  }

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="sg-title-section flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#047857]" />
            {language === 'ta' ? 'இறுதிப் போட்டிப் பாதை' : 'Road to Finale'}
          </h3>
          <p className="sg-helper">Tap any team to highlight their path to the Final.</p>
        </div>

        <div className="flex items-center gap-2">
          {highlightedTeam && (
            <QuietActionButton type="button" onClick={() => setHighlightedTeam(null)}>
              <span>Path: {highlightedTeam}</span>
              <X className="w-4 h-4" />
            </QuietActionButton>
          )}
          <QuietActionButton
            type="button"
            onClick={() => setViewMode((m) => (m === 'list' ? 'bracket' : 'list'))}
          >
            {viewMode === 'list' ? (
              <>
                <Columns className="w-4 h-4 text-[#047857]" /> View bracket
              </>
            ) : (
              <>
                <List className="w-4 h-4 text-[#047857]" /> Stage list
              </>
            )}
          </QuietActionButton>
        </div>
      </div>

      {/* Champion Path Banner when crowned */}
      {(championFixture?.winnerName || tournament?.celebration?.championTeamName) && (
        <RescueCard>
          <div className="flex items-center gap-3">
            <Crown className="w-8 h-8 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-[12px] font-bold uppercase tracking-wider text-amber-500">
                {language === 'ta' ? 'சாம்பியன்' : 'Champion Path'}
              </p>
              <p className="text-[18px] font-extrabold truncate">
                {championFixture?.winnerName || tournament?.celebration?.championTeamName}
              </p>
              {tournament?.prizes?.winnerPrize && (
                <p className="sg-helper">{tournament.prizes.winnerPrize}</p>
              )}
            </div>
          </div>
        </RescueCard>
      )}

      {/* Group Qualifiers if any */}
      {groupedStandings.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedStandings.map(([grpName, rows]) => (
            <RescueCard key={grpName}>
              <p className="text-[13px] font-bold uppercase tracking-wider text-[#047857] dark:text-emerald-400 mb-2">
                {grpName} Top Qualifiers
              </p>
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {rows.slice(0, 4).map((r: any, idx: number) => (
                  <button
                    key={r.id || r.teamName}
                    type="button"
                    onClick={() =>
                      setHighlightedTeam((prev) => (prev === r.teamName ? null : r.teamName))
                    }
                    className="w-full py-2 flex items-center justify-between text-left min-h-[44px]"
                  >
                    <span className="text-[15px] font-bold truncate">
                      {idx + 1}. {r.teamName}
                    </span>
                    <span className="text-[16px] font-black tabular-nums shrink-0">
                      {r.points} pts
                    </span>
                  </button>
                ))}
              </div>
            </RescueCard>
          ))}
        </div>
      )}

      {viewMode === 'list' ? (
        /* MOBILE LIST-FIRST VIEW BY STAGE */
        <div className="space-y-6">
          {roundColumns.map((col) => (
            <section key={col.roundName} className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h4 className="sg-title-section">
                  {language === 'ta' ? draftTamilText(col.roundName) : col.roundName}
                </h4>
                <span className="sg-helper">{col.matches.length} match(es)</span>
              </div>

              <div className="space-y-3">
                {col.matches.map((fx) => {
                  const activePath = isHighlightedMatch(fx);
                  const isLive = fx.status === 'LIVE';
                  const hasWinner = Boolean(fx.winnerName);
                  return (
                    <RescueCard
                      key={fx.id}
                      live={isLive}
                      className={`transition-opacity ${
                        !activePath ? 'opacity-35' : ''
                      } ${hasWinner ? 'border-[#047857]/50' : ''}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold" style={{ color: 'var(--muted)' }}>
                            Match #{fx.matchNumber}
                            {fx.isCommitteeSlot ? ' · Committee slot' : ''}
                            {fx.isReEntrySlot ? ' · Re-entry' : ''}
                          </span>
                          <MatchStatus status={fx.status} />
                        </div>

                        <div className="space-y-1">
                          {renderTeamRow(
                            fx.team1Name,
                            fx.team1TournamentTeamId,
                            fx.team1Score,
                            fx.winnerName === fx.team1Name
                          )}
                          {renderTeamRow(
                            fx.team2Name,
                            fx.team2TournamentTeamId,
                            fx.team2Score,
                            fx.winnerName === fx.team2Name,
                            fx.isCommitteeSlot &&
                              String(fx.team2Name || '').toLowerCase().includes('committee')
                          )}
                        </div>

                        <div
                          className="pt-2 border-t flex items-center justify-between gap-2 text-[13px]"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <span className="truncate font-semibold" style={{ color: 'var(--muted)' }}>
                            {fx.winnerName
                              ? `Winner: ${fx.winnerName}`
                              : [fx.scheduledDate, fx.scheduledTime, fx.groundOrCourt]
                                  .filter(Boolean)
                                  .join(' · ') || 'Scheduled'}
                          </span>
                          {fx.scoringMatchId && (
                            <Link
                              to={`/matches/${fx.scoringMatchId}`}
                              className="font-bold text-[#047857] dark:text-emerald-400 shrink-0 min-h-[36px] inline-flex items-center"
                            >
                              {isLive ? 'Live Score →' : 'Match Centre →'}
                            </Link>
                          )}
                        </div>
                      </div>
                    </RescueCard>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* HORIZONTAL BRACKET COLUMNS */
        <div className="overflow-x-auto pb-3 snap-x">
          <div className="inline-flex items-stretch gap-4 min-w-full">
            {roundColumns.map((col) => (
              <div
                key={col.roundName}
                className="w-[270px] sm:w-[290px] shrink-0 snap-start flex flex-col gap-3"
              >
                <div className="flex items-center justify-between pb-1 border-b" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[14px] font-extrabold text-[#047857] dark:text-emerald-400">
                    {language === 'ta' ? draftTamilText(col.roundName) : col.roundName}
                  </span>
                  <span className="sg-helper">{col.matches.length}</span>
                </div>

                <div className="flex-1 flex flex-col justify-around gap-3">
                  {col.matches.map((fx) => {
                    const activePath = isHighlightedMatch(fx);
                    const isLive = fx.status === 'LIVE';
                    return (
                      <RescueCard
                        key={fx.id}
                        live={isLive}
                        className={!activePath ? 'opacity-35' : ''}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="font-bold" style={{ color: 'var(--muted)' }}>
                              M#{fx.matchNumber}
                            </span>
                            <MatchStatus status={fx.status} />
                          </div>

                          {renderTeamRow(
                            fx.team1Name,
                            fx.team1TournamentTeamId,
                            fx.team1Score,
                            fx.winnerName === fx.team1Name
                          )}
                          {renderTeamRow(
                            fx.team2Name,
                            fx.team2TournamentTeamId,
                            fx.team2Score,
                            fx.winnerName === fx.team2Name,
                            fx.isCommitteeSlot &&
                              String(fx.team2Name || '').toLowerCase().includes('committee')
                          )}

                          {fx.scoringMatchId && (
                            <div className="pt-1 flex justify-end">
                              <Link
                                to={`/matches/${fx.scoringMatchId}`}
                                className="text-[13px] font-bold text-[#047857] dark:text-emerald-400"
                              >
                                {isLive ? 'Live Score →' : 'Open →'}
                              </Link>
                            </div>
                          )}
                        </div>
                      </RescueCard>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Final Champion Column */}
            <RescueCard className="w-[220px] shrink-0 snap-start flex flex-col items-center justify-center text-center gap-2">
              <Crown className="w-10 h-10 text-amber-500" />
              <div className="text-[12px] font-bold uppercase tracking-wider text-amber-500">
                {language === 'ta' ? 'சாம்பியன்' : 'Champion'}
              </div>
              <div className="text-[16px] font-extrabold">
                {championFixture?.winnerName || 'Awaiting Winner'}
              </div>
            </RescueCard>
          </div>
        </div>
      )}
    </div>
  );
};
