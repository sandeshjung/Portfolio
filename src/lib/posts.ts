import data from '../data/posts.json' with { type: 'json' };

export interface Post {
  id: string; slug: string; title: string; excerpt: string; url: string;
  published: string; updated: string; categories: string[]; cover: string | null;
  readingMinutes: number; content: string;
}

export const posts = data as Post[];

const TAG_LABELS: Record<string, string> = {
  'ai': 'AI',
  'artificial-intelligence': 'AI',
  'ai-agent': 'AI Agents',
  'llm': 'LLMs',
  'gdpr': 'GDPR',
  'chatgpt': 'ChatGPT',
  'generative-ai-tools': 'Generative AI',
  'javascript': 'JavaScript',
  'functions-in-javascript': 'JavaScript',
  'hoisting-in-javascript': 'JavaScript',
  'rag': 'RAG',
};

export function tagLabels(categories: string[]): string[] {
  const labels = categories.map((c) => TAG_LABELS[c] ?? c.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
  // the generic "AI" label says little on an AI engineer's blog, so list it last
  return [...new Set(labels)].sort((a, b) => Number(a === 'AI') - Number(b === 'AI'));
}

export const fmtMonth = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const decode = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

export const toText = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export interface Section { id: string; title: string; level: number; html: string }

/** Give every heading an id, and split the post at its headings. */
export function outline(post: Post): { html: string; sections: Section[] } {
  const seen = new Map<string, number>();
  const sections: Section[] = [{ id: '', title: post.title, level: 1, html: '' }];
  const parts = post.content.split(/(<h[23]>[\s\S]*?<\/h[23]>)/);
  const html = parts.map((part) => {
    const m = part.match(/^<h([23])>([\s\S]*)<\/h\1>$/);
    if (!m) {
      sections[sections.length - 1]!.html += part;
      return part;
    }
    const title = toText(m[2]!);
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const id = n ? `${base}-${n + 1}` : base;
    sections.push({ id, title, level: Number(m[1]), html: '' });
    return `<h${m[1]} id="${id}">${m[2]}</h${m[1]}>`;
  }).join('');
  return { html, sections };
}
