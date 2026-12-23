import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { fit, isStill, onFrame, redraw } from '../lib/motion.ts';
import { SearchIndex, toResult, type PlacedDoc, type Result } from '../lib/search.ts';
import { loadDocs as fetchDocs, loadIndex, loadVectors } from '../lib/search-client.ts';

type Star = [x: number, y: number, kind: number, group: number];

interface Props {
  width: number;
  height: number;
  suggestions: string[];
  prerendered: Record<string, Result[]>;
  intro?: ReactNode;
  stars: Star[];
}

type Status = 'idle' | 'loading' | 'ready' | 'keyword-only';

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export default function SkySearch({ width, height, suggestions, prerendered, intro, stars }: Props) {
  const [query, setQuery] = useState(suggestions[0]!);
  const [results, setResults] = useState<Result[]>(prerendered[suggestions[0]!]!);
  const [active, setActive] = useState<number | null>(null);
  const [near, setNear] = useState<PlacedDoc | null>(null);
  const [status, setStatus] = useState<Status>('idle');

  const latest = useRef(query);
  const index = useRef<{ search: SearchIndex; docs: PlacedDoc[] } | null>(null);
  const loadedDocs = useRef<PlacedDoc[] | null>(null);
  const started = useRef(false);

  const loadDocs = () => fetchDocs().then((d) => { loadedDocs.current = d; });

  const run = (q: string) => {
    latest.current = q;
    setActive(null);
    if (prerendered[q]) setResults(prerendered[q]);
    else if (!q.trim()) setResults([]);
    else if (index.current) {
      const { search, docs } = index.current;
      setResults(search.search(q).map((h) => toResult(h, docs)));
    }
  };

  // Passages arrive first and give keyword results; word vectors follow.
  const load = async () => {
    if (started.current) return;
    started.current = true;
    setStatus('loading');
    try {
      index.current = await loadIndex();
      loadedDocs.current = index.current.docs;
      run(latest.current);
    } catch {
      started.current = false; // try again on the next focus
      setStatus('idle');
      return;
    }
    try {
      await loadVectors();
      run(latest.current);
      setStatus('ready');
    } catch {
      setStatus('keyword-only');
    }
  };

  const choose = (q: string) => { setQuery(q); run(q); };

  // --- the sky ---
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef({ results, active, near, changed: 0, now: 0, px: 0, py: 0 });
  if (scene.current.results !== results) { scene.current.results = results; scene.current.changed = scene.current.now; }
  scene.current.active = active;
  scene.current.near = near;

  useEffect(() => { redraw(); }, [results, active, near]);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const colors = ['#ffffff', '#ffb27d', '#8fc0ff', '#c9b8ff'];
    const rand = (n: number) => { const v = Math.sin(n * 91.7) * 47453.5; return v - Math.floor(v); };
    const dust = Array.from({ length: 260 }, (_, i) => [rand(i + 1), rand(i + 500), rand(i + 900)] as const);
    let mx = 0;
    let my = 0;

    const move = (e: globalThis.PointerEvent) => {
      scene.current.px = e.clientX / innerWidth - 0.5;
      scene.current.py = e.clientY / innerHeight - 0.5;
    };
    addEventListener('pointermove', move, { passive: true });

    const off = onFrame(el, (t) => {
      const s = scene.current;
      s.now = t;
      const still = isStill();
      const [w, h] = fit(el, ctx);
      const scale = Math.min(w / width, h / height);
      const ox = (w - width * scale) / 2;
      const oy = (h - height * scale) / 2;
      mx += ((still ? 0 : s.px) - mx) * 0.05;
      my += ((still ? 0 : s.py) - my) * 0.05;
      const grow = still ? 1 : Math.min(1, (t - s.changed) / 0.9);
      const k = 1 - (1 - grow) ** 3;
      const at = (i: number) => {
        const [x, y] = stars[i]!;
        const z = 0.3 + rand(i) * 0.7;
        const sway = still ? 0 : 2.5 * z;
        return [
          ox + x * scale - mx * 46 * z + Math.sin(t * 0.3 + i) * sway,
          oy + y * scale - my * 34 * z + Math.cos(t * 0.26 + i * 1.7) * sway,
        ] as const;
      };

      for (const [x, y, z] of dust) {
        ctx.globalAlpha = 0.12 + 0.3 * z * (0.6 + 0.4 * Math.sin(t * (0.5 + z) + x * 50));
        ctx.fillStyle = '#fff';
        ctx.fillRect(x * w - mx * 14 * z, y * h - my * 10 * z, 0.7 + z, 0.7 + z);
      }

      const lit = new Map(s.results.map((r, i) => [stars[r.doc]![3], i]));
      const any = lit.size > 0;

      // constellation lines: consecutive passages of the same job, project or article
      for (let i = 1; i < stars.length; i++) {
        const g = stars[i]![3];
        if (g !== stars[i - 1]![3]) continue;
        const [ax, ay] = at(i - 1);
        const [bx, by] = at(i);
        if (Math.hypot(ax - bx, ay - by) > 190 * scale) continue;
        const hit = lit.get(g);
        const strong = hit !== undefined && s.active === hit;
        ctx.globalAlpha = hit === undefined ? (any ? 0.17 : 0.28) : (strong ? 0.95 : 0.42) * k;
        ctx.strokeStyle = hit === undefined ? '#aebde8' : '#ffd0ae';
        ctx.lineWidth = strong ? 1.8 : 1;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }

      for (let i = 0; i < stars.length; i++) {
        const [, , kind, g] = stars[i]!;
        const [x, y] = at(i);
        const on = lit.has(g);
        const tw = still ? 1 : 0.75 + 0.25 * Math.sin(t * (1 + rand(i + 60) * 2) + i);
        ctx.globalAlpha = on ? 1 : (any ? 0.75 : 0.95) * tw;
        ctx.fillStyle = colors[kind]!;
        ctx.beginPath(); ctx.arc(x, y, (kind ? 2.7 : 1.9) * (on ? 1.25 : 1), 0, 7); ctx.fill();
      }

      // beams from the question to its matches, then a flare on each
      if (any) {
        const total = s.results.reduce((a, r) => a + r.score, 0);
        const pos = s.results.map((r) => at(r.doc));
        const cx = pos.reduce((a, p, i) => a + p[0] * s.results[i]!.score, 0) / total;
        const cy = pos.reduce((a, p, i) => a + p[1] * s.results[i]!.score, 0) / total;
        pos.forEach(([x, y], i) => {
          const strong = s.active === i;
          const late = Math.max(0, Math.min(1, k * 1.6 - i * 0.18));
          ctx.globalAlpha = strong ? 1 : 0.7;
          ctx.strokeStyle = '#ffb27d';
          ctx.lineWidth = strong ? 2.4 : 1.3;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + (x - cx) * late, cy + (y - cy) * late); ctx.stroke();
          const pulse = still ? 0 : (t * 0.6 + i * 0.25) % 1;
          ctx.globalAlpha = late * (1 - pulse) * 0.6;
          ctx.beginPath(); ctx.arc(x, y, 14 + pulse * 22, 0, 7); ctx.stroke();
          ctx.globalAlpha = late;
          ctx.fillStyle = strong ? '#ffb27d' : '#fff';
          ctx.beginPath(); ctx.arc(x, y, 13 * late, 0, 7); ctx.fill();
          ctx.fillStyle = '#0a0e1c';
          ctx.font = '600 14px "Archivo Variable", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (late > 0.6) ctx.fillText(String(i + 1), x, y + 0.5);
        });
      }

      if (s.near) {
        const [x, y] = [ox + s.near.x * scale, oy + s.near.y * scale];
        ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x - mx * 28, y - my * 20, 11, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    return () => { off(); removeEventListener('pointermove', move); };
  }, [stars, width, height]);

  const nearest = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!loadedDocs.current) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const scale = Math.min(box.width / width, box.height / height);
    const x = (e.clientX - box.left - (box.width - width * scale) / 2) / scale;
    const y = (e.clientY - box.top - (box.height - height * scale) / 2) / scale;
    let best: PlacedDoc | null = null;
    let dist = 30;
    for (const d of loadedDocs.current) {
      const r = Math.hypot(d.x - x, d.y - y);
      if (r < dist) { dist = r; best = d; }
    }
    return best;
  };

  const message = !query.trim() ? 'Type a topic, a tool or a question'
    : results.length ? null
    : status === 'loading' || status === 'idle' ? 'Searching'
    : 'Nothing close to that in my work. Try one of the examples';

  return (
    <div className="sky-grid">
      <div className="sky-copy">
        {intro}

        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <label htmlFor="q">Search my work</label>
          <input
            id="q" type="search" value={query} autoComplete="off" spellCheck={false} enterKeyHint="search"
            onFocus={(e) => { e.currentTarget.select(); load(); }}
            onChange={(e) => { setQuery(e.target.value); run(e.target.value); load(); }}
          />
          <div className="examples">
            {suggestions.map((s) => (
              <button key={s} type="button" aria-pressed={s === query} onClick={() => choose(s)}>{s}</button>
            ))}
          </div>
        </form>

        <div className="results">
          {message && <p className="results-empty" role="status">{message}</p>}
          <ol aria-label="Search results">
            {results.map((r, i) => (
              <li key={r.href + r.snippet} data-active={active === i || undefined}
                onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
                <a href={r.href} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                  <span className="result-no" aria-hidden="true">{i + 1}</span>
                  <span className="result-text">
                    <span className="result-title">{r.title}</span>
                    <span className="result-source">{r.source}</span>
                  </span>
                  <span className="result-ranks">
                    <span className="rank-keyword" data-none={!r.keywordRank || undefined}>{r.keywordRank ? `${ordinal(r.keywordRank)} by keyword` : 'no keyword match'}</span>
                    <span className="rank-meaning" data-none={!r.meaningRank || undefined}>{r.meaningRank ? `${ordinal(r.meaningRank)} by meaning` : 'not close in meaning'}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="map" aria-hidden="true">
        <canvas ref={canvas} style={{ cursor: near ? 'pointer' : undefined }}
          onPointerEnter={() => { loadDocs().catch(() => {}); }}
          onPointerMove={(e) => { if (e.pointerType !== 'touch') setNear(nearest(e)); }}
          onPointerLeave={() => setNear(null)}
          onClick={(e) => { const d = nearest(e); if (d) location.assign(d.href); }} />
        {near && (
          <div className="map-label" data-side={near.x > width / 2 ? 'left' : 'right'}
            style={{ left: `${near.x / width * 100}%`, top: `${near.y / height * 100}%` }}>
            <strong>{near.title}</strong>
            <span>{near.source}</span>
          </div>
        )}
      </div>

      <p className="sky-note">
        {status === 'loading' ? 'Loading 3.7 MB of word vectors. Keyword results show first'
          : status === 'keyword-only' ? 'Word vectors did not load, so results use keywords only'
          : 'Each star is a passage I wrote, placed by meaning. Each constellation is one job, project or article. Search runs in your browser, with no server or LLM: BM25 and vector search, merged by reciprocal rank fusion'}
      </p>
    </div>
  );
}
