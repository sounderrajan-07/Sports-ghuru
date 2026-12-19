import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { DEFAULT_SPORTS } from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { TournamentLogoBadge } from '../../components/tournaments/TournamentLogoStudio.js';
import { MatchStatus } from '../../components/ui/MatchStatus.js';
import {
  RescueCard,
  SelectField,
  SwitchToggle,
  VerifiedTick,
} from '../../components/ui/RescuePrimitives.js';
import { EmptyState, LoadingState } from '../../components/ui/States.js';

export const TournamentsPage: React.FC = () => {
  const { language } = usePreferences();
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [sport, setSport] = useState<string>('');
  const [includeCompleted, setIncludeCompleted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchTournaments = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport) params.set('sport', sport);
        if (includeCompleted) params.set('includeCompleted', 'true');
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

    void fetchTournaments();
  }, [sport, includeCompleted]);

  return (
    <div className="sg-page py-6 sm:py-8 pb-16 space-y-6" style={{ color: 'var(--ink)' }}>
      <header className="space-y-1">
        <h1 className="sg-title-screen">Tournaments &amp; Leagues</h1>
        <p className="sg-helper">
          Live scores, brackets, and open registrations across Chennai and Tamil Nadu.
        </p>
      </header>

      {/* Clean Sport & Archive Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
        <SelectField
          aria-label="Filter by sport"
          value={sport}
          onChange={(e) => setSport(e.target.value)}
        >
          <option value="">All Sports</option>
          {DEFAULT_SPORTS.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </SelectField>

        <SwitchToggle
          label="Show Completed Archive"
          checked={includeCompleted}
          onChange={setIncludeCompleted}
        />
      </div>

      {loading ? (
        <LoadingState label="Loading tournaments..." />
      ) : tournaments.length === 0 ? (
        <EmptyState
          title="No tournaments found"
          description="Try selecting another sport or including completed tournaments."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tournaments.map((t) => {
            const liveFx = Array.isArray(t.liveFixtures) ? t.liveFixtures[0] : null;
            const hasLive = Boolean(t.hasLiveMatches || liveFx);
            const logoCfg = t.logoConfigJson
              ? (() => {
                  try {
                    return JSON.parse(t.logoConfigJson);
                  } catch {
                    return null;
                  }
                })()
              : null;

            return (
              <RescueCard
                key={t.id}
                live={hasLive}
                className="flex flex-col justify-between gap-4 h-full"
              >
                <div className="space-y-3">
                  {/* Max 2 Chips: Sport + LIVE (or Status) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[12px] font-bold truncate"
                        style={{
                          background: 'var(--sg-chip-bg)',
                          color: 'var(--sg-chip-text)',
                        }}
                      >
                        {t.sport}
                      </span>
                      {hasLive ? (
                        <MatchStatus status="LIVE" />
                      ) : t.status === 'COMPLETED' ? (
                        <MatchStatus status="COMPLETED" />
                      ) : null}
                    </div>
                    <span className="text-[13px] font-extrabold text-[#047857] dark:text-emerald-400 tabular-nums shrink-0">
                      {t.entryFeeInr === 0 ? 'Free' : `₹${t.entryFeeInr}`}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <TournamentLogoBadge
                      logoUrl={t.logoUrl}
                      logoConfig={logoCfg}
                      title={t.title}
                      sport={t.sport}
                      size={48}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[17px] font-extrabold leading-snug line-clamp-2">
                        <Link
                          to={`/tournaments/${t.slug}`}
                          className="hover:text-[#047857] dark:hover:text-emerald-400 transition-colors"
                        >
                          {language === 'ta' && t.nameTa ? t.nameTa : t.title}
                        </Link>
                      </h3>
                      <p
                        className="sg-helper mt-0.5 flex items-center gap-1 truncate"
                      >
                        <span className="truncate">{t.organizerName}</span>
                        {t.creatorVerified && <VerifiedTick label="Verified Organiser" />}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-[13px]" style={{ color: 'var(--muted)' }}>
                    <p className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#047857] shrink-0" />
                      <span>
                        {t.startDate} → {t.endDate}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 truncate">
                      <MapPin className="w-4 h-4 text-[#047857] shrink-0" />
                      <span className="truncate">{t.venue}</span>
                    </p>
                  </div>

                  {/* Direct 1-tap Live Score Strip when live */}
                  {liveFx && (
                    <Link
                      to={
                        liveFx.scoringMatchId
                          ? `/matches/${liveFx.scoringMatchId}`
                          : `/tournaments/${t.slug}`
                      }
                      className="block rounded-xl p-3 bg-[#ef4444]/10 border border-[#ef4444]/35 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[14px] font-bold">
                        <span className="truncate">{liveFx.team1Name}</span>
                        <span className="text-[18px] font-black tabular-nums shrink-0">
                          {liveFx.team1Score || '0'}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 text-[14px] font-bold">
                        <span className="truncate">{liveFx.team2Name}</span>
                        <span className="text-[18px] font-black tabular-nums shrink-0">
                          {liveFx.team2Score || '0'}
                        </span>
                      </div>
                    </Link>
                  )}

                  {t.celebration?.championTeamName && !liveFx && (
                    <p className="text-[13px] font-bold text-amber-500 truncate">
                      Champion: {t.celebration.championTeamName}
                    </p>
                  )}
                </div>

                <div
                  className="pt-3 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="sg-helper tabular-nums">
                    {t.registeredCount} / {t.maxParticipants} teams
                  </span>
                  <Link
                    to={`/tournaments/${t.slug}`}
                    className="min-h-[44px] inline-flex items-center gap-1 text-[14px] font-extrabold text-[#047857] dark:text-emerald-400"
                  >
                    <span>{hasLive ? 'Live Centre' : 'Open'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </RescueCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
