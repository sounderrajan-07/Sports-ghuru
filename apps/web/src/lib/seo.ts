import { useEffect } from 'react';

export const DEFAULT_TITLE = 'Sports Ghuru — Live Multi-Sport Scoring, Athletes & Tournaments';
export const DEFAULT_DESCRIPTION =
  'Sports Ghuru: rule-driven live scoring, verified athlete profiles, tournament management, sports academies, and live sports updates across 7+ sports.';

export interface SeoInput {
  title: string;
  description?: string;
  image?: string;
  type?: string;
}

function setMeta(attr: 'name' | 'property', key: string, content?: string) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Sets document title + description/OG/Twitter meta. Used for static routes. */
export function applySeo(title: string, description: string = DEFAULT_DESCRIPTION, image?: string) {
  document.title = title.includes('Sports Ghuru') ? title : `${title} | Sports Ghuru`;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', document.title);
  setMeta('property', 'og:description', description);
  if (image) setMeta('property', 'og:image', image);
  setMeta('name', 'twitter:title', document.title);
  setMeta('name', 'twitter:description', description);
  if (image) setMeta('name', 'twitter:image', image);
}

/**
 * Per-page SEO for detail routes (academy / news / tournament). Updates when
 * `input` becomes available (after fetch) and restores defaults on unmount.
 * Note: this is client-side only — SSR/prerender is still needed for crawlers
 * that don't execute JS.
 */
export function useSeo(input: SeoInput | null) {
  const { title, description, image, type } = input ?? {};
  useEffect(() => {
    if (!title) return;
    applySeo(title, description || DEFAULT_DESCRIPTION, image);
    if (type) setMeta('property', 'og:type', type);
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title, description, image, type]);
}
