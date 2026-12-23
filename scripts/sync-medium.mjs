#!/usr/bin/env node
/**
 * sync-medium.mjs — pull Medium posts into src/data/posts.json.
 *
 *   npm run sync                               # fetch the live Medium feed
 *   npm run sync -- --feed feed.xml            # read a saved feed
 *
 * Medium's feed only carries the latest 10 posts, so posts are merged into the
 * store and never dropped. Astro renders the pages from that file.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const STORE = new URL('../src/data/posts.json', import.meta.url);
const FEED_URL = 'https://medium.com/feed/@sandeshjung';



/**
 * helpers
 */

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const decode = (s) => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&amp;/g, '&');

const stripTags = (html) => decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

const truncate = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s—-]+$/, '') + '…';
};



/**
 * feed parsing
 */

const field = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
  return m ? m[1].trim() : '';
};

function parseFeed(xml) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);

  return items.map((item) => {
    const link = decode(field(item, 'link')).split('?')[0];
    const guid = field(item, 'guid');
    const categories = [...item.matchAll(/<category><!\[CDATA\[([^\]]*)\]\]><\/category>/g)].map((m) => m[1]);
    let title = decode(field(item, 'title'));
    let raw = field(item, 'content:encoded');

    // Medium sometimes opens the body with the full headline as an <h3>, and
    // truncates the RSS <title>; use the full one and drop the duplicate.
    const lead = raw.match(/^\s*<h[34]>([\s\S]*?)<\/h[34]>/);
    if (lead && norm(stripTags(lead[1])).startsWith(norm(title))) {
      title = stripTags(lead[1]);
      raw = raw.slice(lead[0].length);
    }

    const content = sanitize(raw);
    const text = stripTags(content);
    const firstPara = stripTags((content.match(/<p>([\s\S]*?)<\/p>/) || ['', ''])[1]);
    const cover = (content.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null;
    const slug = link.split('/').pop().replace(/-[0-9a-f]{8,}$/, '');

    return {
      id: guid.split('/').pop(),
      slug,
      title,
      excerpt: truncate(firstPara || text, 200),
      url: link,
      published: new Date(field(item, 'pubDate')).toISOString(),
      updated: field(item, 'atom:updated') || new Date(field(item, 'pubDate')).toISOString(),
      categories,
      cover,
      readingMinutes: Math.max(1, Math.round(text.split(' ').length / 230)),
      content,
    };
  });
}



/**
 * sanitize Medium's HTML down to a small, known-safe subset
 */

const ALLOWED = {
  p: [], br: [], strong: [], em: [], a: ['href'], img: ['src', 'alt'],
  figure: [], figcaption: [], h3: [], h4: [], blockquote: [], pre: [], code: [],
  ul: [], ol: [], li: [], hr: [], sub: [], sup: [],
};
const RENAME = { b: 'strong', i: 'em', h3: 'h2', h4: 'h3' }; // page title is the h1
const VOID = new Set(['br', 'img', 'hr']);

function sanitize(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<iframe[^>]*src="([^"]*)"[^>]*>[\s\S]*?<\/iframe>/gi, (_, src) =>
      /^https:\/\//.test(decode(src))
        ? `<p class="post-embed"><a href="${esc(decode(src))}">View embedded content ↗</a></p>`
        : '')
    .replace(/<img[^>]*medium\.com\/_\/stat[^>]*>/gi, '') // Medium's tracking pixel
    .replace(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, (_, close, rawTag, attrStr) => {
      const tag = rawTag.toLowerCase();
      const canonical = { b: 'strong', i: 'em' }[tag] ?? tag;
      if (!(canonical in ALLOWED)) return '';
      const out = RENAME[tag] ?? tag;
      if (close) return VOID.has(out) ? '' : `</${out}>`;

      const attrs = {};
      for (const [, name, value] of attrStr.matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) {
        if (ALLOWED[canonical].includes(name.toLowerCase())) attrs[name.toLowerCase()] = decode(value);
      }

      let extra = '';
      if (out === 'a') {
        if (!/^(https?:|mailto:)/i.test(attrs.href || '')) delete attrs.href;
        else extra = ' target="_blank" rel="noopener noreferrer"';
      }
      if (out === 'img') {
        if (!/^https:\/\//i.test(attrs.src || '')) return '';
        attrs.alt ??= '';
        extra = ' loading="lazy" decoding="async"';
      }

      const attrOut = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
      return `<${out}${attrOut}${extra}>`;
    });
}



/**
 * main
 */

async function main() {
  const feedArg = process.argv.indexOf('--feed');
  let xml;
  if (feedArg > -1) {
    xml = await readFile(process.argv[feedArg + 1], 'utf8');
  } else {
    const res = await fetch(FEED_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (portfolio blog sync)' } });
    if (!res.ok) throw new Error(`Medium feed returned ${res.status}`);
    xml = await res.text();
  }

  const fresh = parseFeed(xml);
  if (!fresh.length) throw new Error('No <item>s in the feed — refusing to overwrite the blog');

  const stored = existsSync(STORE) ? JSON.parse(await readFile(STORE, 'utf8')) : [];
  const byId = new Map(stored.map((p) => [p.id, p]));
  for (const p of fresh) byId.set(p.id, p);
  const posts = [...byId.values()].sort((a, b) => b.published.localeCompare(a.published));

  await writeFile(STORE, JSON.stringify(posts, null, 2) + '\n');
  console.log(`Stored ${posts.length} posts (${fresh.length} from feed).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
