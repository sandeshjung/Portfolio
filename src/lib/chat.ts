import { about, education, experience, profile, projects, skills, workingOn } from '../data/site.ts';
import { loadIndex, loadVectors } from './search-client.ts';
import type { PlacedDoc } from './search.ts';

/** Address of the worker in worker/. Without it, the chat quotes the site instead. */
const ENDPOINT: string | undefined = import.meta.env.PUBLIC_CHAT_URL || undefined;

export interface Source { title: string; href: string }
export interface Reply { text: string; sources: Source[]; quoted: boolean; note?: string }

const within = (ms: number, p: Promise<unknown>) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]).catch(() => {});

const list = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Common questions, answered from the site's data when the AI is not available. */
const job = (id: string) => experience.find((j) => j.id === id)!;
const DIRECT: { match: RegExp; text: string; source: Source }[] = [
  { match: /\b(contact|e-?mail|reach|get in touch|linkedin|github)\b/i, text: `Email ${profile.email}, or find Sandesh on LinkedIn (${profile.linkedin}) and GitHub (${profile.github}).`, source: { title: 'Contact', href: '/#contact' } },
  { match: /\b(available|availability|hir(e|ing)|open to|freelance|job offer)\b/i, text: `Yes. Sandesh is open to AI/ML engineering roles, both remote and in Nepal. Email ${profile.email}.`, source: { title: 'Contact', href: '/#contact' } },
  { match: /\bnepali\b.*\b(model|llm|language|token|text|nlp)|\btokeni[sz]er\b/i, text: `At ${job('work-bajra-technologies').company}: ${job('work-bajra-technologies').points[1]} On the side: ${projects[2]!.description}`, source: { title: 'Nepali Tokenizer', href: `/#${projects[2]!.id}` } },
  { match: /\b(rag|retrieval)\b.*\b(built|build|production|experience|work|system)|\b(built|build|experience|work)\b.*\b(rag|retrieval)\b/i, text: `At ${job('work-tech-beetle-technology').company}: ${job('work-tech-beetle-technology').points[0]} In the ${projects[0]!.title} project: ${projects[0]!.points[0]}.`, source: { title: projects[0]!.title, href: `/#${projects[0]!.id}` } },
  { match: /\b(stud(y|ied)|degree|universit(y|ies)|college|education|school|graduat\w*)\b/i, text: `${education[0]!.degree} at ${education[0]!.school} (${education[0]!.dates}).`, source: { title: 'Education', href: '/#education' } },
  { match: /\b(now|currently|current (job|work|project)|these days|working on|building)\b/i, text: workingOn, source: { title: 'About', href: '/#about' } },
  { match: /\b(where .*work(ed)?|work(ed)? (at|for)|companies|employers?|work history|job history|work experience)\b/i, text: `Sandesh has worked at ${list(experience.map((j) => j.company))}.`, source: { title: 'Work experience', href: '/#experience' } },
  { match: /\b(skills?|tech stack|technolog(y|ies)|programming languages?)\b/i, text: skills.map((g) => `${g.title}: ${g.items.slice(0, 7).join(', ')}.`).join(' '), source: { title: 'Technical skills', href: '/#skills' } },
  { match: /\b(projects?|portfolio)\b/i, text: `Projects on this site: ${list(projects.map((p) => p.title))}.`, source: { title: 'Selected projects', href: '/#projects' } },
  { match: /\b(hobb(y|ies)|photo\w*|camera|free time|outside work)\b/i, text: 'Photography: mountains, old streets and whatever the light is doing that day.', source: { title: 'Photography', href: '/#photography' } },
  { match: /\b(based|live|lives|located|location)\b/i, text: `${profile.location}. Sandesh works remote-first.`, source: { title: 'About', href: '/#about' } },
  { match: /\bwho (is|are)\b.*\b(sandesh|he|you|this)\b|\babout (sandesh|him)\b/i, text: about[0]!, source: { title: 'About', href: '/#about' } },
];

interface Found { docs: PlacedDoc[]; ids: number[]; good: number[]; direct?: (typeof DIRECT)[number] }

async function find(question: string, earlier: string[]): Promise<Found> {
  const { docs, search } = await loadIndex();
  await within(6000, loadVectors());
  let query = question;
  let hits = search.search(query, 10);
  // a follow-up like "tell me more" has nothing to search for on its own
  if (hits.length < 2 && earlier.length && /\b(more|that|this|it|those|why|how|else|elaborate|example)\b/i.test(question)) { query = `${earlier.at(-1)} ${question}`; hits = search.search(query, 10); }
  // worth showing to a person: covers most of the question; jobs and projects before articles
  const good = hits.filter((h) => h.meaningRank && search.coverage(query, h.doc) >= (docs[h.doc]!.kind === 'writing' ? 0.8 : 0.5))
    .map((h) => h.doc).sort((a, b) => Number(docs[a]!.kind === 'writing') - Number(docs[b]!.kind === 'writing'));
  return { docs, ids: hits.slice(0, 5).map((h) => h.doc), good, direct: DIRECT.find((d) => d.match.test(question)) };
}

function sourcesOf({ docs, good, direct }: Found): Source[] {
  const all = [...(direct ? [direct.source] : []), ...good.map((i) => ({ title: docs[i]!.kind === 'work' ? `${docs[i]!.title}, ${docs[i]!.source}` : docs[i]!.title, href: docs[i]!.href }))];
  return all.filter((s, i) => all.findIndex((o) => o.href === s.href) === i).slice(0, 3);
}

function quote(found: Found, note?: string): Reply {
  const { docs, good, direct } = found;
  if (direct) return { text: direct.text, sources: [direct.source], quoted: false, note };
  if (!good.length) return { text: 'I only answer questions about Sandesh, and I found nothing on this site about that. You could ask about jobs, projects, skills or education.', sources: [], quoted: false, note };
  const t = docs[good[0]!]!.text;
  return { text: t.length > 340 ? `${t.slice(0, t.lastIndexOf(' ', 340))}…` : t, sources: sourcesOf(found), quoted: true, note };
}

/** Pull the text out of a server-sent-events stream, whichever shape the model uses. */
async function read(body: ReadableStream<Uint8Array>, onText: (t: string) => void) {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = '';
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += value ?? '';
    const lines = buffer.split('\n');
    buffer = done ? '' : lines.pop()!;
    for (const line of lines) {
      const data = line.match(/^data:\s*(.*)$/)?.[1];
      if (!data || data === '[DONE]') continue;
      try {
        const j = JSON.parse(data);
        out += j.response ?? j.choices?.[0]?.delta?.content ?? '';
      } catch { /* a partial or non-text event */ }
    }
    onText(out.replace(/\*\*/g, '').trimStart());
    if (done) return out.trim();
  }
}

export async function ask(question: string, earlier: string[], onText: (t: string) => void): Promise<Reply> {
  const found = await find(question, earlier);
  if (!ENDPOINT) return quote(found);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, earlier: earlier.slice(-2), passages: found.ids }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 429) return quote(found, 'That was a lot of questions in one minute, so this comes straight from the site.');
    if (!res.ok || !res.body) throw new Error(String(res.status));
    const text = await read(res.body, onText);
    if (!text) throw new Error('empty');
    return { text: text.replace(/\*\*/g, ''), sources: sourcesOf(found), quoted: false };
  } catch {
    return quote(found, 'The AI is resting for now, so this comes straight from the site.');
  }
}

export const isAI = !!ENDPOINT;
