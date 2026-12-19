import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, Sparkles, Star } from 'lucide-react';
import { Badge } from '../common/Badge.js';

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80';

interface AcademyCardProps {
  academy: any;
  onBookTrial: (academy: any) => void;
}

/**
 * Shared academy card (previously duplicated in HomePage and
 * AcademiesSearchPage with slightly different fields/markup).
 * Tolerates both API shapes: coverImageUrl/coverPhotoUrl,
 * rating/ratingAvg, monthlyFeeMin/monthlyFeeStarting.
 *
 * SG-UI-23/24/25/26/27/31: badges sit INSIDE the image (12px inset, max 2),
 * one neutral sport chip, ink 2-line titles, broken-image fallback with
 * initials, white rating pill on image, aligned footer, no white wash.
 */
export const AcademyCard: React.FC<AcademyCardProps> = ({ academy, onBookTrial }) => {
  const [imgError, setImgError] = useState(false);
  const sportsList: string[] = academy.sports || JSON.parse(academy.sportsJson || '[]');
  const localities = academy.locations?.map((l: any) => l.locality).join(', ') || 'Chennai';
  const cover = academy.coverImageUrl || academy.coverPhotoUrl || FALLBACK_COVER;
  const rating = academy.ratingAvg ?? academy.rating;
  const fee = academy.monthlyFeeMin ?? academy.monthlyFeeStarting;
  const feeLabel = fee ? `₹${Number(fee).toLocaleString('en-IN')}/mo` : 'Fee on request';
  const hasGirlsBatch =
    academy.name?.toLowerCase().includes('girls') ||
    academy.name?.toLowerCase().includes('veera mangai') ||
    academy.description?.toLowerCase().includes('girl') ||
    (Array.isArray(academy.facilities) &&
      academy.facilities.some((f: string) => f.toLowerCase().includes('girl')));
  const initials = String(academy.name || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="group sg-card overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-0.5">
      <div>
        {/* Photo banner — fixed 16/10, badges inside the frame */}
        <div className="relative w-full overflow-hidden" style={{ aspectRatio: '16 / 10', background: 'var(--sg-chip-bg)' }}>
          {imgError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1" aria-label={`${academy.name} image unavailable`}>
              <span className="text-3xl font-black sg-primary-text" aria-hidden="true">{initials}</span>
              <span className="text-[11px] font-semibold sg-muted-text uppercase tracking-wide">Academy photo coming soon</span>
            </div>
          ) : (
            <img
              src={cover}
              alt={`${academy.name} training facility`}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          )}

          {/* Max 2 badges on image: Verified + Free Trial (SG-UI-24) */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 max-w-[70%]">
            <span className="bg-emerald-700 text-white font-bold text-[11px] uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Verified
            </span>
          </div>

          {academy.hasFreeTrial !== false && (
            <div className="absolute top-3 right-3 bg-emerald-700 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Free Trial
            </div>
          )}

          {rating !== undefined && rating !== null && Number(academy.reviewCount || 0) >= 5 && (
            <div
              className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[13px] font-bold shadow-sm border"
              style={{ background: 'var(--sg-rating-pill-bg)', color: 'var(--sg-rating-pill-text)', borderColor: 'var(--border)' }}
            >
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
              <span className="tabular-nums">{typeof rating === 'number' ? rating.toFixed(1) : rating}</span>
              {academy.reviewCount ? <span className="opacity-70 font-semibold">({academy.reviewCount})</span> : null}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
            {sportsList.slice(0, 1).map((s: string) => (
              <Badge key={s} variant="sport">
                {s}
              </Badge>
            ))}
            {hasGirlsBatch && (
              <span className="inline-flex items-center text-[11px] font-bold uppercase px-2 py-0.5 rounded-full sg-women-chip">
                Girls Batches
              </span>
            )}
          </div>

          <h3 className="text-[17px] font-bold sg-text-ink leading-snug line-clamp-2 min-h-[48px]" title={academy.name}>
            <Link to={`/academies/${academy.slug}`} className="hover:text-[var(--primary)] transition-colors">
              {academy.isFeatured && (
                <Star className="inline w-4 h-4 fill-amber-400 text-amber-400 mr-1 align-[-2px]" aria-label="Featured academy" />
              )}
              {academy.name}
            </Link>
          </h3>

          {(academy.tagline || academy.description) && (
            <p className="text-[13px] sg-muted-text mt-1.5 line-clamp-2 leading-relaxed">
              {academy.tagline || academy.description}
            </p>
          )}

          <div className="mt-3 pt-3 flex items-center gap-2 text-xs sg-muted-text" style={{ borderTop: '1px solid var(--border)' }}>
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{localities}</span>
          </div>
        </div>
      </div>

      {/* Footer actions — aligned, single-line buttons (SG-UI-27) */}
      <div className="px-4 sm:px-5 pb-4 sm:pb-5">
        <div className="pt-3 flex items-center justify-between gap-2" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="shrink-0 min-w-0">
            <span className="text-[11px] sg-muted-text uppercase block font-semibold">From</span>
            <span className="text-base font-extrabold sg-text-ink tabular-nums whitespace-nowrap">{feeLabel}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/academies/${academy.slug}`}
              className="sg-btn-secondary touch-target !px-3 text-[13px]"
            >
              Details
            </Link>
            <button
              type="button"
              onClick={() => onBookTrial(academy)}
              className="sg-btn-primary touch-target !px-3.5 text-[13px] min-w-[96px]"
            >
              Book Trial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
