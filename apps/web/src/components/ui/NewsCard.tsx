import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Newspaper } from 'lucide-react';

interface NewsCardProps {
  story: any;
  imageHeightClass?: string;
  accent?: 'emerald' | 'pink' | 'blue';
  showSummary?: boolean;
  footerLeft?: string;
}

const ACCENTS = {
  emerald: {
    card: 'hover:border-[var(--primary)]',
    badge: 'bg-black/60 text-white backdrop-blur-md',
    title: 'group-hover:text-[var(--primary)]',
    read: 'sg-primary-text',
    shadow: '',
  },
  pink: {
    card: 'hover:border-pink-500/50 hover:shadow-xl hover:shadow-pink-500/5',
    badge: 'bg-pink-600/90 text-white font-black uppercase shadow-sm',
    title: 'group-hover:text-pink-500',
    read: 'text-pink-500 font-bold',
    shadow: '',
  },
  blue: {
    card: 'hover:border-[var(--primary)]',
    badge: 'bg-black/60 text-white backdrop-blur-md',
    title: 'group-hover:text-[var(--primary)]',
    read: 'sg-primary-text font-semibold',
    shadow: '',
  },
} as const;

/** Shared news/story card (previously copy-pasted 3× in HomePage). */
export const NewsCard: React.FC<NewsCardProps> = ({
  story,
  imageHeightClass = 'h-44',
  accent = 'emerald',
  showSummary = false,
  footerLeft,
}) => {
  const a = ACCENTS[accent];
  const [imgError, setImgError] = useState(false);
  return (
    <Link
      to={`/news/${story.slug}`}
      className={`group sg-card ${a.card} overflow-hidden flex flex-col justify-between transition-all`}
    >
      <div className={`relative ${imageHeightClass} overflow-hidden`} style={{ background: 'var(--sg-chip-bg)' }}>
        {imgError || !story.imageUrl ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5" aria-hidden="true">
            <Newspaper className="w-7 h-7 sg-muted-text" />
            <span className="text-[11px] font-bold uppercase tracking-wide sg-muted-text">{story.sport}</span>
          </div>
        ) : (
          <img
            src={story.imageUrl}
            alt={story.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        )}
        <span className={`absolute top-2 left-2 ${a.badge} text-xs font-bold px-2 py-0.5 rounded`}>
          {story.sport}
        </span>
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className={`font-bold text-sm sg-text-ink ${a.title} transition-colors line-clamp-2 leading-snug`}>
            {story.title}
          </h3>
          {showSummary && story.summary && (
            <p className="mt-2 text-xs sg-muted-text line-clamp-2 leading-relaxed">{story.summary}</p>
          )}
        </div>
        <div
          className={`flex items-center justify-between text-xs sg-muted-text ${
            showSummary ? 'mt-4 pt-2' : 'mt-2'
          }`}
          style={showSummary ? { borderTop: '1px solid var(--border)' } : undefined}
        >
          <span>{footerLeft ?? story.authorName}</span>
          <span className={`${a.read} flex items-center`}>
            Read <ChevronRight className="w-3 h-3" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
};
