import { about, education, experience, faq, profile, projects, skills } from '../data/site.ts';
import { outline, posts, toText } from './posts.ts';
import type { Doc } from './search.ts';

const MAX = 700;

/** split long section text at sentence ends so passages stay comparable */
function chunk(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const s of text.match(/[^.!?]+(?:[.!?]+|$)\s*/g) ?? [text]) {
    if (cur && cur.length + s.length > MAX) { out.push(cur.trim()); cur = ''; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** every passage visitors can search: one per job bullet, project and post section */
export function buildCorpus(): Doc[] {
  const docs: Doc[] = [];

  for (const j of experience) {
    for (const text of j.points) {
      docs.push({ parent: j.id, kind: 'work', title: j.role, source: j.company, href: `/#${j.id}`, text });
    }
  }
  for (const p of projects) {
    for (const text of [`${p.description} ${p.stack.join(', ')}.`, ...p.points]) {
      docs.push({ parent: p.id, kind: 'project', title: p.title, source: 'Project', href: `/#${p.id}`, text });
    }
  }
  for (const post of posts) {
    for (const s of outline(post).sections) {
      const prose = toText(s.html.replace(/<pre[\s\S]*?<\/pre>/g, ' ').replace(/<figcaption[\s\S]*?<\/figcaption>/g, ' '));
      if (prose.length < 80) continue;
      for (const text of chunk(prose)) {
        docs.push({ parent: post.slug, kind: 'writing', title: post.title, source: s.level === 1 ? 'Article' : s.title, href: `/blog/${post.slug}/${s.id && `#${s.id}`}`, text });
      }
    }
  }
  for (const text of about) docs.push({ parent: 'about', kind: 'about', title: 'About', source: profile.name, href: '/#about', text });
  for (const s of skills) docs.push({ parent: 'skills', kind: 'about', title: 'Technical skills', source: s.title, href: '/#skills', text: s.items.join(', ') });
  for (const e of education) docs.push({ parent: 'education', kind: 'about', title: 'Education', source: e.school, href: '/#education', text: `${e.degree}, ${e.dates}` });
  // the other questions repeat the about text
  for (const f of faq.filter((f) => /based|available/.test(f.q))) docs.push({ parent: 'faq', kind: 'about', title: f.q, source: 'Questions', href: '/#faq', text: f.a });
  return docs;
}
