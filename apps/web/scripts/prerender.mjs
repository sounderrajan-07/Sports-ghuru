/**
 * Build-time prerender for public detail pages (P2 SEO).
 *
 * Generates, from the live API, one static HTML shell per academy/news/
 * tournament slug under dist/<section>/<slug>/index.html. Each shell is the
 * normal Vite SPA entry with the correct <title>, meta description,
 * Open Graph/Twitter tags, JSON-LD structured data and a <noscript> content
 * block injected — so crawlers and social scrapers that don't run JS still
 * see meaningful metadata/content, while browsers hydrate the real SPA.
 *
 * Usage:
 *   npm run --workspace=@sports-ghuru/web build
 *   # API must be reachable, then:
 *   API_BASE_URL=http://localhost:5000/api/v1 SITE_URL=https://sportsghuru.in \
 *     npm run --workspace=@sports-ghuru/web prerender
 *
 * If the API is unreachable the script warns and exits 0 (build stays green)
 * unless PRERENDER_REQUIRED=1 is set. Also writes dist/sitemap.xml.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(webRoot, 'dist');
const templatePath = join(distDir, 'index.html');
const API_BASE = (process.env.API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
const SITE_URL = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const LIMIT = 100;
const MAX_PAGES = 20;

const escHtml = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s = '') => escHtml(s).replace(/"/g, '&quot;');

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

async function collectAll(path) {
  const seen = new Set();
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const json = await fetchJson(`${path}${path.includes('?') ? '&' : '?'}limit=${LIMIT}&page=${page}`);
    const batch = Array.isArray(json.data) ? json.data : [];
    let fresh = 0;
    for (const item of batch) {
      if (item?.slug && !seen.has(item.slug)) {
        seen.add(item.slug);
        out.push(item);
        fresh++;
      }
    }
    if (batch.length < LIMIT || fresh === 0) break;
  }
  return out;
}

function renderShell(template, { title, description = '', image, jsonLd, noscriptHtml, url }) {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(title)} | Sports Ghuru</title>`);
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    `$1${escAttr(description)}$2`,
  );
  const headInserts = [
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(description)}" />`,
    `<meta property="og:url" content="${escAttr(url)}" />`,
    image ? `<meta property="og:image" content="${escAttr(image)}" />` : '',
    `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean);
  html = html.replace('</head>', `${headInserts.join('\n    ')}\n  </head>`);
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root"></div>\n    <noscript><main><h1>${escHtml(title)}</h1>${noscriptHtml}</main></noscript>`,
  );
  return html;
}

async function main() {
  if (!existsSync(templatePath)) {
    throw new Error(`Template not found at ${templatePath} — run the web build first.`);
  }
  const template = readFileSync(templatePath, 'utf8');

  const [academies, news, tournaments] = await Promise.all([
    collectAll('/academies'),
    collectAll('/news'),
    collectAll('/tournaments'),
  ]);
  console.log(`Prerender: ${academies.length} academies, ${news.length} news, ${tournaments.length} tournaments`);

  let count = 0;
  const sitemapUrls = [
    '/', '/academies', '/athletes', '/leaderboards', '/tournaments', '/news',
    '/scores', '/events', '/coaches', '/facilities', '/camps', '/courses',
  ];

  for (const a of academies) {
    const url = `${SITE_URL}/academies/${a.slug}`;
    const description = (a.tagline || a.description || '').slice(0, 160);
    const localities = (a.locations || []).map((l) => l.locality).filter(Boolean).join(', ');
    const html = renderShell(template, {
      title: a.name,
      description,
      image: a.coverImageUrl || a.coverPhotoUrl,
      url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SportsActivityLocation',
        name: a.name,
        description,
        url,
        ...(a.coverImageUrl || a.coverPhotoUrl ? { image: a.coverImageUrl || a.coverPhotoUrl } : {}),
        ...(localities ? { address: { '@type': 'PostalAddress', addressLocality: localities, addressRegion: 'Tamil Nadu', addressCountry: 'IN' } } : {}),
      },
      noscriptHtml: `<p>${escHtml(description)}</p>${localities ? `<p>${escHtml(localities)}</p>` : ''}`,
    });
    const dir = join(distDir, 'academies', a.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    sitemapUrls.push(`/academies/${a.slug}`);
    count++;
  }

  for (const n of news) {
    const url = `${SITE_URL}/news/${n.slug}`;
    const description = (n.summary || '').slice(0, 160);
    const html = renderShell(template, {
      title: n.title,
      description,
      image: n.imageUrl,
      url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: n.title,
        description,
        ...(n.imageUrl ? { image: n.imageUrl } : {}),
        ...(n.publishedAt ? { datePublished: n.publishedAt } : {}),
        author: { '@type': 'Organization', name: n.authorName || 'Sports Ghuru Editorial Desk' },
        publisher: { '@type': 'Organization', name: 'Sports Ghuru' },
        mainEntityOfPage: url,
      },
      noscriptHtml: `<p>${escHtml(description)}</p>`,
    });
    const dir = join(distDir, 'news', n.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    sitemapUrls.push(`/news/${n.slug}`);
    count++;
  }

  for (const t of tournaments) {
    const url = `${SITE_URL}/tournaments/${t.slug}`;
    const description = (
      t.description ||
      `${t.sport || 'Sports'} tournament in ${t.city || 'Chennai'} — fixtures, draws and registrations.`
    ).slice(0, 160);
    const html = renderShell(template, {
      title: t.title,
      description,
      url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SportsEvent',
        name: t.title,
        description,
        ...(t.startDate ? { startDate: t.startDate } : {}),
        ...(t.endDate ? { endDate: t.endDate } : {}),
        location: {
          '@type': 'Place',
          name: [t.venue, t.city].filter(Boolean).join(', '),
        },
        organizer: { '@type': 'Organization', name: t.organizerName || 'Sports Ghuru' },
        url,
      },
      noscriptHtml: `<p>${escHtml(description)}</p><p>${escHtml([t.venue, t.city].filter(Boolean).join(', '))}</p>`,
    });
    const dir = join(distDir, 'tournaments', t.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    sitemapUrls.push(`/tournaments/${t.slug}`);
    count++;
  }

  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapUrls.map((u) => `  <url><loc>${escHtml(SITE_URL + u)}</loc></url>`).join('\n') +
    `\n</urlset>\n`;
  writeFileSync(join(distDir, 'sitemap.xml'), sitemap);

  console.log(`Prerender complete: ${count} detail shells + sitemap.xml (${sitemapUrls.length} URLs) written to dist/`);
}

main().catch((err) => {
  console.warn(`Prerender skipped: ${err.message}`);
  if (process.env.PRERENDER_REQUIRED === '1') process.exit(1);
});
