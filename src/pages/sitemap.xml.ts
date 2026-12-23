import { SITE } from '../data/site.ts';
import { posts } from '../lib/posts.ts';

// Post pages canonicalise to Medium, so they are intentionally left out.
export function GET() {
  const lastmod = posts[0]!.updated.slice(0, 10);
  const urls = ['/', '/blog/'].map((p) => `  <url>\n    <loc>${SITE}${p}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
