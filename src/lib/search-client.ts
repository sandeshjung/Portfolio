/** Browser-side loading of the search index, shared by the sky search and the chat. */
import { Embedder, SearchIndex, type PlacedDoc } from './search.ts';

async function get(path: string) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
}

/** Run once and share the result, but allow another try after a failure. */
function once<T>(fn: () => Promise<T>) {
  let pending: Promise<T> | null = null;
  return () => {
    pending ??= fn().catch((e) => { pending = null; throw e; });
    return pending;
  };
}

export const loadDocs = once<PlacedDoc[]>(async () => (await get('/model/index.json')).json());

/** Keyword search, ready as soon as the passages are. */
export const loadIndex = once(async () => {
  const docs = await loadDocs();
  return { docs, search: new SearchIndex(docs) };
});

/** Adds search by meaning to the same index (3.7 MB). */
export const loadVectors = once(async () => {
  const { search } = await loadIndex();
  const [vocab, vectors] = await Promise.all([
    get('/model/vocab.txt').then((r) => r.text()),
    get('/model/vectors.bin').then((r) => r.arrayBuffer()),
  ]);
  search.addVectors(new Embedder(vocab.split('\n'), new Int8Array(vectors)));
});
