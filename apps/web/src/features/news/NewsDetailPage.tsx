import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useSeo } from '../../lib/seo.js';
import {
  Calendar,
  Clock,
  Eye,
  ArrowLeft,
  Share2,
  Bookmark,
  Check,
  Flame,
  Tag,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

export const NewsDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [article, setArticle] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [lang, setLang] = useState<'en' | 'ta'>('en');

  useEffect(() => {
    const fetchArticle = async () => {
      setLoading(true);
      try {
        const readKey = `sg_read_${slug}`;
        const isNewReader = typeof window !== 'undefined' && !localStorage.getItem(readKey);
        const res = await api.get(`/news/${slug}`, {
          headers: isNewReader ? { 'x-sg-new-reader': '1' } : undefined,
        });
        if (res.data.success) {
          if (res.data.data?.redirectToSlug) {
            navigate(`/news/${res.data.data.redirectToSlug}`, { replace: true });
            return;
          }
          if (isNewReader && typeof window !== 'undefined') {
            localStorage.setItem(readKey, '1');
          }
          setArticle(res.data.data);
          setLang('en');
        }
      } catch (err) {
        console.error('Failed to load news article', err);
      } finally {
        setLoading(false);
      }
    };

    if (slug) fetchArticle();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug, navigate]);

  useSeo(
    article
      ? {
          title: article.metaTitle || article.title,
          description: (article.metaDescription || article.summary || '').slice(0, 160),
          image: article.ogImageUrl || article.imageUrl,
          type: 'article',
        }
      : null,
  );

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    if (slug) api.post(`/news/${slug}/share`).catch(() => {});
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 py-16">
        <div className="max-w-4xl mx-auto px-4 space-y-6">
          <div className="h-8 w-40 bg-slate-900 animate-pulse rounded" />
          <div className="h-14 w-full bg-slate-900 animate-pulse rounded-xl" />
          <div className="h-96 w-full bg-slate-900 animate-pulse rounded-2xl" />
          <div className="space-y-4">
            <div className="h-4 w-full bg-slate-900 animate-pulse rounded" />
            <div className="h-4 w-5/6 bg-slate-900 animate-pulse rounded" />
            <div className="h-4 w-4/6 bg-slate-900 animate-pulse rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
        <h2 className="text-2xl font-bold text-white mb-2">Article Not Found</h2>
        <p className="text-slate-400 text-sm mb-6">The sports story you requested may have been archived or moved.</p>
        <Link
          to="/news"
          className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Sports Newsroom
        </Link>
      </div>
    );
  }

  // Split content into readable paragraphs if necessary
  const hasTamil = article.tamilStatus === 'APPROVED' && Boolean(article.titleTa && article.contentTa);
  const displayTitle = lang === 'ta' && hasTamil ? article.titleTa : article.title;
  const displaySubtitle = lang === 'ta' && hasTamil ? article.subtitleTa : article.subtitle;
  const displaySummary = lang === 'ta' && hasTamil ? article.summaryTa || article.summary : article.summary;
  const displayContent = lang === 'ta' && hasTamil ? article.contentTa : article.content;
  const paragraphs = (displayContent || '').split('\n\n');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="bg-slate-900/60 border-b border-slate-800/80 sticky top-20 z-30 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link
            to="/news"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to All Sports News
          </Link>

          <div className="flex items-center gap-2">
            {hasTamil && (
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 rounded-md ${lang === 'en' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('ta')}
                  className={`px-2.5 py-1 rounded-md ${lang === 'ta' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'}`}
                >
                  தமிழ்
                </button>
              </div>
            )}
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link Copied!' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 mt-8">
        {/* Category & Status Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <Link
            to={`/news?sport=${article.sport}`}
            className="bg-emerald-500 text-slate-950 text-xs font-extrabold uppercase px-3 py-1 rounded-full tracking-wider hover:bg-emerald-400 transition-colors"
          >
            {article.sport}
          </Link>

          {article.isBreaking && (
            <span className="bg-red-600 text-white text-xs font-extrabold uppercase px-3 py-1 rounded-full tracking-wider flex items-center gap-1 animate-pulse">
              <Flame className="w-3.5 h-3.5 fill-white" /> BREAKING NEWS
            </span>
          )}

          <span className="bg-slate-800 text-slate-300 text-xs font-semibold px-3 py-1 rounded-full">
            {article.category}
          </span>
        </div>

        {/* Headline & Dek */}
        <h1 className="text-[28px] sm:text-[34px] font-extrabold sg-text-ink tracking-tight leading-[1.2]">
          {displayTitle}
        </h1>
        {displaySubtitle && (
          <p className="mt-2 text-base sm:text-lg text-slate-300 font-semibold leading-snug">
            {displaySubtitle}
          </p>
        )}

        {/* Article Summary Lead */}
        <p className="mt-4 text-lg sm:text-xl text-slate-300 font-normal leading-relaxed border-l-4 border-emerald-500 pl-4 py-1">
          {displaySummary}
        </p>

        {/* Metadata & Author Row */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 py-4 border-y border-slate-800 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-700 flex items-center justify-center font-bold text-white text-sm">
              {article.authorName[0]}
            </div>
            <div>
              <div className="font-bold text-white text-sm">{article.authorName}</div>
              <div className="text-xs text-slate-400">Sports Ghuru Bureau • Sports Desk</div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400" />
              {new Date(article.publishedAt).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {article.readTimeMinutes} min read
            </span>
            {Number(article.viewsCount || 0) > 0 && (
              <>
                <span aria-hidden="true">•</span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 sg-primary-text" />
                  {Number(article.viewsCount).toLocaleString('en-IN')} reads
                </span>
              </>
            )}
          </div>
        </div>

        {/* Hero Image — full colour, no white wash (SG-UI-19/31) */}
        <div className="mt-8 relative rounded-2xl overflow-hidden sg-card">
          <img
            src={article.imageUrl}
            alt={article.coverAlt || article.title}
            className="w-full h-auto max-h-[500px] object-cover" loading="lazy" decoding="async" />
          <div className="bg-slate-900/90 text-slate-400 text-xs px-4 py-2 flex items-center justify-between border-t border-slate-800">
            <span>{article.coverCredit || `Sports Ghuru Exclusive Photography • ${article.sport}`}</span>
            <span>{article.sourceAttribution || 'Verified Source'}</span>
          </div>
        </div>

        {/* Main Editorial Text */}
        <div className="mt-10 prose prose-invert max-w-none space-y-5 text-slate-200 text-base sm:text-lg leading-relaxed">
          {paragraphs.map((p: string, idx: number) => {
            const trimmed = p.trim();
            if (trimmed.startsWith('## ')) {
              return <h2 key={idx} className="text-xl sm:text-2xl font-black text-white pt-2">{trimmed.slice(3)}</h2>;
            }
            if (trimmed.startsWith('### ')) {
              return <h3 key={idx} className="text-lg sm:text-xl font-bold text-emerald-300 pt-1">{trimmed.slice(4)}</h3>;
            }
            if (trimmed.startsWith('> ')) {
              return (
                <blockquote key={idx} className="border-l-4 border-emerald-500 pl-4 italic text-slate-300 bg-slate-900/50 py-2 rounded-r-xl">
                  {trimmed.slice(2)}
                </blockquote>
              );
            }
            return (
              <p key={idx} className={idx === 0 ? 'first-letter:text-4xl first-letter:font-black first-letter:text-emerald-400 first-letter:mr-1' : ''}>
                {trimmed}
              </p>
            );
          })}
        </div>

        {/* Tags */}
        {article.tags && article.tags.length > 0 && (
          <div className="mt-12 pt-6 border-t border-slate-800">
            <div className="flex items-center gap-2 mb-3 text-xs font-bold text-slate-400 uppercase tracking-wider">
              <Tag className="w-3.5 h-3.5 text-blue-400" /> Story Tags:
            </div>
            <div className="flex flex-wrap gap-2">
              {article.tags.map((tag: string) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Callout: Book Academy Trial */}
        <div className="mt-12 bg-gradient-to-r from-blue-950/80 to-slate-900 border border-blue-800/50 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-xl">
          <div>
            <span className="text-xs uppercase font-bold text-emerald-400 tracking-wider">
              Sports Development Pathway
            </span>
            <h3 className="text-lg font-bold text-white mt-1">
              Train in professional {article.sport} academies in your city
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Connect with verified coaching centers, review amenities, and book a free trial assessment today.
            </p>
          </div>
          <Link
            to={`/academies?sport=${article.sport}`}
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs shrink-0 text-center transition-all shadow-lg shadow-emerald-500/20"
          >
            Find {article.sport} Academies
          </Link>
        </div>

        {/* Related Stories */}
        {article.related && article.related.length > 0 && (
          <section className="mt-16 pt-10 border-t border-slate-800">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-xl font-black text-white">More in {article.sport}</h3>
                <p className="text-xs text-slate-400">Recommended stories from our editorial desk</p>
              </div>
              <Link
                to={`/news?sport=${article.sport}`}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
              >
                View All <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {article.related.map((rel: any) => (
                <Link
                  key={rel.id}
                  to={`/news/${rel.slug}`}
                  className="group bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={rel.imageUrl}
                      alt={rel.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" decoding="async" />
                    <span className="absolute top-2 left-2 bg-slate-900/90 text-emerald-400 text-xs font-bold px-2 py-0.5 rounded">
                      {rel.sport}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h4 className="font-bold text-sm text-white group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                      {rel.title}
                    </h4>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                      <span>{rel.readTimeMinutes} min read</span>
                      <span className="text-blue-400 font-semibold flex items-center gap-0.5">
                        Read Story <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};

