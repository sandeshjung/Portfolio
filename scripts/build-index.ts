/**
 * Runs before every dev server and build. Writes:
 *   public/model/index.json — the passages, loaded when someone searches
 *   src/data/map.json       — map positions and the prerendered
 *                             results for the suggested queries
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { UMAP } from 'umap-js';
import { buildCorpus } from '../src/lib/corpus.ts';
import { Embedder, SearchIndex, dot, embedDoc, toResult, KINDS, type PlacedDoc } from '../src/lib/search.ts';
import { suggestions } from '../src/data/suggestions.ts';

const W = 900;
const H = 760;
const PAD = 70;

const docs = buildCorpus();
const bin = readFileSync('public/model/vectors.bin');
const embedder = new Embedder(readFileSync('public/model/vocab.txt', 'utf8').split('\n'), new Int8Array(bin.buffer, bin.byteOffset, bin.length));
const vectors = docs.map((d) => embedDoc(embedder, d));

// seeded, so the sky only changes when the content does
let seed = 8848;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const umap = new UMAP({
  nComponents: 2, nNeighbors: 10, minDist: 0.5, spread: 1.4, nEpochs: 600, random,
  distanceFn: (a, b) => 1 - dot(a as unknown as Float32Array, b as unknown as Float32Array),
});
const raw = umap.fit(vectors.map((v) => [...v]));

// UMAP leaves unrelated topics on far-off islands. Blending each coordinate with
// its rank keeps the neighbourhoods but fills the map evenly.
const place = (axis: 0 | 1, size: number) => {
  const vals = raw.map((p) => p[axis]!);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const order = [...vals.keys()].sort((a, b) => vals[a]! - vals[b]!);
  const rank = new Map(order.map((i, r) => [i, r / (vals.length - 1)]));
  return vals.map((v, i) => Math.round((PAD + (0.35 * (v - lo) / (hi - lo) + 0.65 * rank.get(i)!) * (size - PAD * 2)) * 10) / 10);
};
const xs = place(0, W);
const ys = place(1, H);
const xy = xs.map((x, i): [number, number] => [x, ys[i]!]);

const index = new SearchIndex(docs);
index.addVectors(embedder);

const placed: PlacedDoc[] = docs.map((d, i) => ({ ...d, x: xy[i]![0], y: xy[i]![1] }));

const nearest: Record<string, string[]> = {};
const articles = [...new Set(docs.filter((d) => d.kind === 'writing').map((d) => d.parent))];
const centroid = (parent: string) => {
  const sum = new Float32Array(embedder.dims);
  docs.forEach((d, i) => { if (d.parent === parent) vectors[i]!.forEach((x, k) => { sum[k]! += x; }); });
  const n = Math.hypot(...sum);
  return sum.map((x) => x / n);
};
const centres = new Map(articles.map((a) => [a, centroid(a)]));
for (const a of articles) {
  nearest[a] = articles.filter((b) => b !== a)
    .sort((x, y) => dot(centres.get(a)!, centres.get(y)!) - dot(centres.get(a)!, centres.get(x)!)).slice(0, 2);
}

const parents = [...new Set(docs.map((d) => d.parent))];

const map = {
  width: W, height: H, nearest,
  // [x, y, kind, constellation]; one constellation per job, project or article
  stars: docs.map((d, i) => [xy[i]![0], xy[i]![1], KINDS.indexOf(d.kind), parents.indexOf(d.parent)]),
  prerendered: Object.fromEntries(suggestions.map((q) => [q, index.search(q).map((h) => toResult(h, placed))])),
};
writeFileSync('src/data/map.json', JSON.stringify(map));
writeFileSync('public/model/index.json', JSON.stringify(placed));
console.log(`Indexed ${docs.length} passages.`);

const probe = process.argv.slice(2);
for (const q of probe) {
  console.log(`\n${q}`);
  for (const h of index.search(q)) console.log(`  kw ${h.keywordRank ?? '-'}  mean ${h.meaningRank ?? '-'}  ${docs[h.doc]!.title.slice(0, 50)} | ${docs[h.doc]!.source.slice(0, 40)}`);
}
