/**
 * Hybrid search over the site's own content: BM25 + static word vectors,
 * merged with reciprocal rank fusion. The build script and the browser run
 * this same file, so the prerendered results match the live ones.
 */

export type Kind = 'work' | 'project' | 'writing' | 'about';

export const KINDS: Kind[] = ['writing', 'work', 'project', 'about'];

export interface Doc {
  /** results are limited to one passage per parent */
  parent: string;
  kind: Kind;
  title: string;
  /** what the passage belongs to: employer, article, section */
  source: string;
  href: string;
  text: string;
}

export interface Hit {
  doc: number;
  keywordRank: number | null;
  meaningRank: number | null;
  score: number;
}

const RRF_K = 60;
const CANDIDATES = 20;
/** cosine below this is noise for this model; drop before fusion */
const MIN_SIMILARITY = 0.37;

const STOP = new Set(('a an and are as at be been but by can did do does for from had has have he his how i if in into is it its me my not of on or she so than that the their them then there these they this to was we were what when where which who why will with you your').split(' '));

const words = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '').match(/[a-z0-9]+|[^\sa-z0-9]/g) ?? [];

const stem = (w: string) => w.length > 4 ? w.replace(/(?:ing|ers?|ed|es|s)$/, '') : w.replace(/([^s])s$/, '$1');
const terms = (s: string) => words(s).filter((w) => /[a-z0-9]/.test(w) && !STOP.has(w)).map(stem);

export class Embedder {
  readonly dims: number;
  #ids: Map<string, number>;
  #vectors: Int8Array;

  constructor(vocab: string[], vectors: Int8Array) {
    this.#ids = new Map(vocab.map((t, i) => [t, i]));
    this.#vectors = vectors;
    this.dims = vectors.length / vocab.length;
  }

  /** greedy longest-match WordPiece, as the model was trained with */
  #tokens(word: string): number[] {
    const out: number[] = [];
    let start = 0;
    while (start < word.length) {
      let end = word.length;
      let id: number | undefined;
      for (; end > start; end--) {
        id = this.#ids.get((start ? '##' : '') + word.slice(start, end));
        if (id !== undefined) break;
      }
      if (id === undefined) return [];
      out.push(id);
      start = end;
    }
    return out;
  }

  embed(text: string): Float32Array {
    const v = new Float32Array(this.dims);
    for (const word of words(text)) {
      for (const id of this.#tokens(word)) {
        for (let d = 0; d < this.dims; d++) v[d]! += this.#vectors[id * this.dims + d]!;
      }
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  }
}

export const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
};

export const embedDoc = (e: Embedder, d: Doc) => e.embed(`${d.title}. ${d.source}. ${d.text}`);

export class SearchIndex {
  #docs: Doc[];
  #tf: Map<string, number>[];
  #len: number[];
  #avg: number;
  #df = new Map<string, number>();
  #embedder: Embedder | null = null;
  #vectors: Float32Array[] = [];

  constructor(docs: Doc[]) {
    this.#docs = docs;
    this.#tf = docs.map((d) => {
      const tf = new Map<string, number>();
      for (const t of terms(`${d.title} ${d.source} ${d.text}`)) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.#df.set(t, (this.#df.get(t) ?? 0) + 1);
      return tf;
    });
    this.#len = this.#tf.map((tf) => [...tf.values()].reduce((a, b) => a + b, 0));
    this.#avg = this.#len.reduce((a, b) => a + b, 0) / docs.length;
  }

  /** until this is called, search is keyword-only */
  addVectors(embedder: Embedder) {
    this.#vectors = this.#docs.map((d) => embedDoc(embedder, d));
    this.#embedder = embedder;
  }

  /** share of the query's meaningful words that a passage contains, 0–1 */
  coverage(query: string, doc: number): number {
    const q = [...new Set(terms(query))];
    return q.length ? q.filter((t) => this.#tf[doc]!.has(t)).length / q.length : 0;
  }

  #keyword(query: string): number[] {
    const q = [...new Set(terms(query))];
    const n = this.#docs.length;
    return this.#tf
      .map((tf, i) => {
        let s = 0;
        for (const t of q) {
          const f = tf.get(t);
          if (!f) continue;
          const df = this.#df.get(t)!;
          s += Math.log(1 + (n - df + 0.5) / (df + 0.5)) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * this.#len[i]! / this.#avg));
        }
        return [i, s] as const;
      })
      .filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, CANDIDATES).map(([i]) => i);
  }

  #meaning(query: string): number[] {
    if (!this.#embedder) return [];
    const q = this.#embedder.embed(query);
    return this.#vectors
      .map((v, i) => [i, dot(q, v)] as const)
      .filter(([, s]) => s >= MIN_SIMILARITY).sort((a, b) => b[1] - a[1]).slice(0, CANDIDATES).map(([i]) => i);
  }

  search(query: string, limit = 4): Hit[] {
    const keyword = this.#keyword(query);
    const meaning = this.#meaning(query);
    const hits = [...new Set([...keyword, ...meaning])].map((doc): Hit => {
      const k = keyword.indexOf(doc);
      const m = meaning.indexOf(doc);
      return {
        doc,
        keywordRank: k < 0 ? null : k + 1,
        meaningRank: m < 0 ? null : m + 1,
        score: (k < 0 ? 0 : 1 / (RRF_K + k + 1)) + (m < 0 ? 0 : 1 / (RRF_K + m + 1)),
      };
    }).sort((a, b) => b.score - a.score);

    const parents = new Set<string>();
    return hits.filter((h) => {
      const p = this.#docs[h.doc]!.parent;
      if (parents.has(p)) return false;
      parents.add(p);
      return true;
    }).slice(0, limit);
  }
}

/** a passage with its position on the map */
export interface PlacedDoc extends Doc { x: number; y: number }

export interface Result extends Hit {
  kind: Kind; title: string; source: string; href: string; snippet: string; x: number; y: number;
}

const snippet = (t: string) => t.length <= 150 ? t : `${t.slice(0, t.lastIndexOf(' ', 150)).replace(/[,;:.\s—-]+$/, '')}…`;

export function toResult(hit: Hit, docs: PlacedDoc[]): Result {
  const { kind, title, source, href, text, x, y } = docs[hit.doc]!;
  return { ...hit, kind, title, source, href, x, y, snippet: snippet(text) };
}
