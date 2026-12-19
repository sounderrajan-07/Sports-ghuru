import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronRight, Clock, MapPin } from 'lucide-react';
import { MatchStatus } from './MatchStatus.js';
import { SPORT_META_DISPLAY } from './SportSelectorGrid.js';
import { useAuth } from '../../context/AuthContext.js';
import { canScoreMatch } from '../../lib/matchAccess.js';

export const TeamIdentity: React.FC<{
  name: string;
  shortCode?: string;
  logoUrl?: string | null;
  subtitle?: string;
  isLeader?: boolean;
}> = ({ name, shortCode, logoUrl, subtitle, isLeader = false }) => {
  const [logoFailed, setLogoFailed] = React.useState(false);
  const code = (shortCode || name || 'TM').trim().slice(0, 3).toUpperCase();
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoUrl && !logoFailed ? (
        <img
          src={logoUrl}
          alt={name}
          onError={() => setLogoFailed(true)}
          className="w-9 h-9 rounded-lg object-contain border sg-chip-neutral shrink-0"
          style={{ padding: 2 }}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div
          className="w-9 h-9 rounded-lg sg-chip-neutral flex items-center justify-center font-bold text-xs shrink-0"
          style={{ color: 'var(--sg-nav-active)' }}
          aria-hidden="true"
        >
          {code}
        </div>
      )}
      <div className="min-w-0">
        <div className={`text-[16px] text-[var(--ink)] truncate flex items-center gap-1.5 ${isLeader ? 'font-bold' : 'font-semibold'}`}>
          {isLeader && <span className="sg-live-dot" style={{ background: 'var(--primary-strong)', width: 6, height: 6 }} aria-label="Leading" />}
          <span className="truncate">{name}</span>
        </div>
        {subtitle && <div className="sg-helper truncate">{subtitle}</div>}
      </div>
    </div>
  );
};

function getCountdownLabel(matchTime?: string | null, status?: string): string | null {
  const st = (status || '').toUpperCase();
  if (!matchTime || (st !== 'SCHEDULED' && st !== 'UPCOMING' && st !== 'READY')) return null;
  const target = new Date(matchTime);
  if (Number.isNaN(target.getTime())) return String(matchTime).slice(0, 16);
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) return target.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) return `Starts in ${days}d ${hours}h`;
  const mins = Math.max(1, Math.floor((diffMs % 3600000) / 60000));
  return totalHours >= 1 ? `Starts in ${totalHours}h ${mins}m` : `Starts in ${mins}m`;
}

function isYetToBat(score?: string | null): boolean {
  return /yet to bat/i.test(String(score || ''));
}

export interface MatchCardProps {
  match: any;
}

/**
 * Live score card (SG-UI-09/10/11/12/13): the score is the hero
 * (28-32px/800 tabular), white surface lifting off the page, no nested
 * pale boxes, max 2 neutral chips, LIVE is the only red.
 */
export const MatchCard: React.FC<MatchCardProps> = ({ match }) => {
  const { user } = useAuth();
  const viewerCanScore = canScoreMatch(match, user);
  const sport = match.sport || 'Cricket';
  const sportMeta = SPORT_META_DISPLAY[sport];
  const countdown = getCountdownLabel(match.matchTime || match.scheduledAt, match.status);

  const scoreUnitLabel =
    sport === 'Cricket'
      ? 'Runs/Wkt'
      : sport === 'Football' || sport === 'Hockey'
      ? 'Goals'
      : sport === 'Badminton' || sport === 'Tennis' || sport === 'Volleyball'
      ? 'Sets / Pts'
      : 'Points';

  const statusUpper = String(match.status || '').toUpperCase();
  const isLive = statusUpper === 'LIVE';
  const detailPath = match.isScoringMatch ? `/matches/${match.id}` : '/scores';
  const title = match.tournamentName || match.title || '';
  const winner = match.winnerName || null;

  const renderScore = (score?: string | null, isLeaderSide = false) => {
    if (isYetToBat(score)) {
      return <span className="text-sm font-medium italic sg-muted-text">Yet to bat</span>;
    }
    if (!score || score === '—' || score === '-') {
      return <span className="text-2xl font-extrabold sg-muted-text tabular-nums">—</span>;
    }
    return (
      <span
        className="text-[32px] leading-none font-extrabold tabular-nums"
        style={{ color: isLive ? 'var(--sg-live-score)' : 'var(--ink)' }}
      >
        {score}
      </span>
    );
  };

  return (
    <article className={`sg-card flex flex-col justify-between transition-shadow hover:shadow-lg ${isLive ? 'sg-card-live' : ''}`}>
      <div>
        {/* Top Meta Row: strictly max 2 chips (sport + status), countdown as quiet text */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full sg-chip-neutral text-[12px] font-bold uppercase shrink-0">
                {sportMeta ? <span aria-hidden="true">{sportMeta.emoji}</span> : null}
                <span>{sport}</span>
              </span>
              {countdown ? (
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold sg-muted-text">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {countdown}
                </span>
              ) : match.format ? (
                <span className="text-[13px] font-semibold sg-muted-text truncate">
                  {match.format}
                </span>
              ) : null}
            </div>
            {title && (
              <Link
                to={detailPath}
                title={title}
                className="block mt-1.5 text-[13px] font-semibold sg-muted-text uppercase tracking-wide hover:text-[var(--primary)] truncate transition-colors"
              >
                {title}
              </Link>
            )}
          </div>
          <MatchStatus status={match.status} isVerified={Boolean(match.isVerified)} />
        </div>

        {/* Team Faceoff: score is the hero, rows separated by a divider */}
        <div className="my-1">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <TeamIdentity
              name={match.team1Name}
              shortCode={match.team1Short}
              logoUrl={match.team1Logo}
              isLeader={Boolean(winner && winner === match.team1Name)}
            />
            <div className="text-right shrink-0">
              {renderScore(match.team1Score, winner === match.team1Name)}
              {!isYetToBat(match.team1Score) && match.team1Score && match.team1Score !== '—' && (
                <div className="text-[11px] sg-muted-text uppercase font-semibold mt-0.5">{scoreUnitLabel}</div>
              )}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)' }} />

          <div className="flex items-center justify-between gap-3 py-2.5">
            <TeamIdentity
              name={match.team2Name}
              shortCode={match.team2Short}
              logoUrl={match.team2Logo}
              isLeader={Boolean(winner && winner === match.team2Name)}
            />
            <div className="text-right shrink-0">
              {renderScore(match.team2Score, winner === match.team2Name)}
              {!isYetToBat(match.team2Score) && match.team2Score && match.team2Score !== '—' && (
                <div className="text-[11px] sg-muted-text uppercase font-semibold mt-0.5">{scoreUnitLabel}</div>
              )}
            </div>
          </div>
        </div>

        {/* Status / Result line — quiet text, no box */}
        <p className="text-xs sg-muted-text leading-relaxed line-clamp-2 min-h-[16px]">
          {winner ? (
            <>
              <strong className="sg-text-ink font-bold">{winner} won</strong>
              {match.statusDetail ? ` • ${match.statusDetail}` : ''}
            </>
          ) : (
            match.statusDetail || 'Fixture scheduled'
          )}
        </p>
      </div>

      {/* Footer Venue + Actions */}
      <div
        className="mt-3 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs sg-muted-text"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{match.venue || 'TBD'}</span>
          </span>
          {match.matchTime && (
            <span className="hidden sm:inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {String(match.matchTime).slice(0, 10)}
            </span>
          )}
        </div>

        {match.isScoringMatch && viewerCanScore ? (
          <div className="flex items-center gap-2 shrink-0">
            <Link to={`/matches/${match.id}`} className="sg-btn-secondary touch-target !min-h-[40px] text-xs">
              Scorecard
            </Link>
            <Link to={`/matches/${match.id}/score`} className="sg-btn-primary touch-target !min-h-[40px] text-xs">
              Live Console <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : match.isScoringMatch ? (
          <Link to={`/matches/${match.id}`} className="sg-btn-secondary touch-target !min-h-[40px] text-xs">
            View Scorecard <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <Link to="/matches" className="sg-btn-secondary touch-target !min-h-[40px] text-xs">
            Match Center <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </article>
  );
};
