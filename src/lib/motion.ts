/**
 * Shared animation clock. Callbacks run only while their element is on screen,
 * the tab is visible and motion is on (visitor's system setting or the toggle).
 */
const KEY = 'motion';
// this module is also loaded while prerendering, where there is no window
const inBrowser = typeof window !== 'undefined';
const reduced = inBrowser ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const isStill = () => {
  const saved = localStorage.getItem(KEY);
  return saved ? saved === 'off' : !!reduced?.matches;
};

const listeners = new Set<() => void>();
export const onMotionChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function setMotion(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  apply();
}
function apply() {
  document.documentElement.classList.toggle('still', isStill());
  listeners.forEach((fn) => fn());
  wake();
}
reduced?.addEventListener('change', apply);

type Tick = (seconds: number) => void;
const ticks = new Map<Element, { fn: Tick; visible: boolean }>();
let frame = 0;
let clock = 0;
let last = 0;

function run(now: number) {
  frame = 0;
  clock += Math.min(0.05, (now - last) / 1000);
  last = now;
  let any = false;
  for (const t of ticks.values()) if (t.visible) { any = true; t.fn(clock); }
  if (any && !isStill()) frame = requestAnimationFrame(run);
}
function wake() {
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); }
}

const io = inBrowser ? new IntersectionObserver((entries) => {
  for (const e of entries) { const t = ticks.get(e.target); if (t) t.visible = e.isIntersecting; }
  wake();
}, { rootMargin: '10%' }) : null;

/** Run `fn` every frame while `el` is visible. When motion is off it runs once per wake. */
export function onFrame(el: Element, fn: Tick) {
  ticks.set(el, { fn, visible: false });
  io?.observe(el);
  return () => { ticks.delete(el); io?.unobserve(el); };
}
/** Ask for a redraw, for when something changed while motion is off. */
export const redraw = wake;

/** Size a canvas to its box at the screen's density. Returns CSS-pixel size. */
export function fit(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const d = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return [w, h] as const;
}
