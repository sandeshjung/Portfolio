/** Small looping diagrams, one per project, each showing what the project does. */
import { fit, onFrame } from './motion.ts';

interface Ink { fg: string; soft: string; accent: string }
type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number, ink: Ink) => void;

const ease = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const FONT = '"Archivo Variable", system-ui, sans-serif';

const tile = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { c.beginPath(); c.roundRect(x, y, w, h, 6); };

/** next-token prediction: each new token attends to all the ones before it */
const gpt: Draw = (c, w, h, t, ink) => {
  const tokens = ['The', 'model', 'reads', 'every', 'token', 'before', 'it'];
  const step = t * 1.3 % (tokens.length + 2.5);
  const n = Math.min(tokens.length, Math.floor(step) + 1);
  c.font = `500 ${Math.min(17, w / 24)}px ${FONT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const gap = 6;
  const natural = tokens.reduce((a, s) => a + c.measureText(s).width + 16 + gap, 0);
  if (natural > w * 0.94) c.font = `500 ${Math.min(17, w / 24) * (w * 0.94 - 154) / (natural - 154)}px ${FONT}`;
  const widths = tokens.map((s) => c.measureText(s).width + 16);
  let x = (w - widths.reduce((a, b) => a + b + gap, -gap)) / 2;
  const y = h * 0.68;
  const mid = widths.map((tw) => { const m = x + tw / 2; x += tw + gap; return m; });
  const k = ease((step - (n - 1)) * 2.4);
  for (let i = 0; i < n - 1; i++) {
    const weight = 0.2 + 0.8 * hash(n * 13 + i * 7);
    c.strokeStyle = ink.accent; c.globalAlpha = weight * k; c.lineWidth = 0.6 + weight * 2.4;
    const a = mid[n - 1]!; const b = mid[i]!;
    c.beginPath(); c.moveTo(a, y - 20);
    c.quadraticCurveTo((a + b) / 2, y - 20 - Math.min(h * 0.95, Math.abs(a - b) * 0.75) * k, lerp(a, b, k), y - 20);
    c.stroke();
  }
  for (let i = 0; i < n; i++) {
    const on = i === n - 1;
    c.globalAlpha = on ? k : 1;
    const dy = on ? (1 - k) * 12 : 0;
    tile(c, mid[i]! - widths[i]! / 2, y - 15 + dy, widths[i]!, 30);
    c.fillStyle = on ? ink.accent : ink.soft; c.fill();
    c.fillStyle = on ? '#fff' : ink.fg; c.fillText(tokens[i]!, mid[i]!, y + 1 + dy);
  }
};

/** byte-pair merges on Nepali text: neighbours join into longer tokens */
const bpe: Draw = (c, w, h, t, ink) => {
  const parts = ['ने', 'पा', 'ली', 'भा', 'षा', 'को', 'पा', 'ठ'];
  // gap i sits between part i and i+1; the value is the merge step that closes it
  const merge: Record<number, number> = { 0: 1, 3: 2, 6: 3, 1: 4, 4: 5 };
  const step = t * 0.9 % 8.5;
  const size = Math.min(34, w / 13);
  c.font = `500 ${size}px "Kohinoor Devanagari", "Noto Sans Devanagari", "Nirmala UI", sans-serif`;
  c.textBaseline = 'middle'; c.textAlign = 'left';
  const pad = size * 0.36;
  const closed = parts.map((_, i) => merge[i] ? ease((step - merge[i]) * 1.8) * (1 - ease(step - 7.4)) : 0);
  const widths = parts.map((p) => c.measureText(p).width);
  const gaps = closed.map((k) => lerp(pad * 2 + 8, 0, k));
  let x = (w - widths.reduce((a, b) => a + b, 0) - gaps.slice(0, -1).reduce((a, b) => a + b, 0)) / 2;
  const y = h * 0.5;
  const xs = parts.map((_, i) => { const at = x; x += widths[i]! + gaps[i]!; return at; });
  for (let i = 0; i < parts.length; i++) {
    let j = i;
    while (j < parts.length - 1 && closed[j]! > 0.5) j++;
    const fresh = Array.from({ length: j - i }, (_, k) => step - (merge[i + k] ?? 0)).some((d) => d > 0 && d < 1.3);
    tile(c, xs[i]! - pad, y - size * 0.95, xs[j]! + widths[j]! - xs[i]! + pad * 2, size * 1.9);
    c.fillStyle = fresh ? ink.accent : ink.soft; c.fill();
    c.fillStyle = fresh ? '#fff' : ink.fg;
    c.fillText(parts.slice(i, j + 1).join(''), xs[i]!, y + size * 0.06);
    i = j;
  }
};

/** GRPO: score a group of samples, push towards the ones above the group mean */
const grpo: Draw = (c, w, h, t, ink) => {
  const N = 9;
  const round = Math.floor(t / 2.6);
  const k = ease((t / 2.6 - round) * 1.8);
  const reward = (r: number, i: number) => { const lift = Math.min(1, (r % 6) / 5); return 0.12 + 0.3 * lift + hash(r * 31 + i * 17) * lerp(0.42, 0.3, lift); };
  const fresh = round % 6 === 0;
  const vals = Array.from({ length: N }, (_, i) => lerp(fresh ? 0 : reward(round - 1, i), reward(round, i), k));
  const mean = vals.reduce((a, b) => a + b, 0) / N;
  const base = h * 0.88; const span = h * 0.95; const step = w * 0.8 / N; const x0 = w * 0.1;
  vals.forEach((v, i) => {
    tile(c, x0 + i * step + step * 0.18, base - v * span, step * 0.64, v * span);
    c.fillStyle = v > mean ? ink.accent : ink.soft; c.fill();
  });
  c.strokeStyle = ink.fg; c.lineWidth = 1.5; c.setLineDash([5, 5]);
  c.beginPath(); c.moveTo(w * 0.06, base - mean * span); c.lineTo(w * 0.94, base - mean * span); c.stroke(); c.setLineDash([]);
};

/** obstacle detection: a sweep finds things in the path and boxes them */
const obstacle: Draw = (c, w, h, t, ink) => {
  const ox = w / 2; const oy = h * 0.96; const R = Math.min(w * 0.48, h * 0.88);
  c.strokeStyle = ink.fg; c.lineWidth = 1;
  for (let i = 1; i <= 3; i++) { c.globalAlpha = 0.22; c.beginPath(); c.arc(ox, oy, R * i / 3, Math.PI, 0); c.stroke(); }
  const a = Math.PI * (1 + 0.5 + 0.5 * Math.sin(t * 1.1));
  for (let i = 0; i < 26; i++) {
    c.globalAlpha = 0.1 * (1 - i / 26); c.fillStyle = ink.accent;
    const dir = Math.cos(t * 1.1) > 0 ? -1 : 1;
    c.beginPath(); c.moveTo(ox, oy); c.arc(ox, oy, R, a + dir * i * 0.018, a + dir * (i + 1) * 0.018, dir < 0); c.fill();
  }
  c.globalAlpha = 1; c.strokeStyle = ink.accent; c.lineWidth = 2;
  c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); c.stroke();
  for (const [ang, dist, s] of [[1.2, 0.72, 13], [1.42, 0.44, 10], [1.66, 0.8, 16], [1.84, 0.55, 11]] as const) {
    const x = ox + Math.cos(Math.PI * ang) * R * dist; const y = oy + Math.sin(Math.PI * ang) * R * dist;
    const seen = ease(1 - Math.abs(a - Math.PI * ang) / 0.55);
    c.globalAlpha = 1; c.fillStyle = ink.fg; c.beginPath(); c.arc(x, y, s * 0.36, 0, 7); c.fill();
    if (seen > 0) { const b = s * lerp(2, 1.15, seen); c.globalAlpha = seen; c.strokeStyle = ink.accent; c.strokeRect(x - b, y - b, b * 2, b * 2); }
  }
};

/** gradient descent rolling down a loss surface */
const descent: Draw = (c, w, h, t, ink) => {
  const cx = w * 0.6; const cy = h * 0.54; const rot = -0.35;
  c.save(); c.translate(cx, cy); c.rotate(rot);
  c.strokeStyle = ink.fg; c.lineWidth = 1;
  for (let i = 1; i <= 8; i++) { c.globalAlpha = 0.42 - i * 0.035; c.beginPath(); c.ellipse(0, 0, i * i * 1.5 + i * 13, i * i * 0.65 + i * 6.5, 0, 0, 7); c.stroke(); }
  const run = Math.floor(t / 6); const n = Math.min(26, (t % 6) * 6);
  let x = (hash(run) > 0.5 ? -1 : 1) * w * 0.33; let y = (hash(run + 3) - 0.5) * h * 0.5; let vx = 0; let vy = 0;
  c.globalAlpha = 1; c.strokeStyle = ink.accent; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y);
  for (let i = 0; i < n; i++) { const f = Math.min(1, n - i); vx = vx * 0.72 - x * 0.055; vy = vy * 0.72 - y * 0.3; x += vx * f; y += vy * f; c.lineTo(x, y); }
  c.stroke(); c.fillStyle = ink.accent; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.restore();
};

const sketches: Record<string, Draw> = { gpt, bpe, grpo, obstacle, descent };

export function mountSketch(canvas: HTMLCanvasElement) {
  const draw = sketches[canvas.dataset.sketch!]!;
  const ctx = canvas.getContext('2d')!;
  onFrame(canvas, (t) => {
    const s = getComputedStyle(canvas);
    const [w, h] = fit(canvas, ctx);
    ctx.save();
    draw(ctx, w, h, t + 3.4, { fg: s.color, soft: s.getPropertyValue('--soft'), accent: s.getPropertyValue('--accent') });
    ctx.restore();
  });
}
