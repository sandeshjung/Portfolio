/** Page-wide motion: scroll progress, reveals, changing light, gallery, toggle. */
import { bringToLife } from './living.ts';
import { isStill, onMotionChange, setMotion } from './motion.ts';
import { mountSketch } from './sketches.ts';

const root = document.documentElement;
const all = <T extends HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];

/* --- scroll progress: every [data-p] gets --p from 0 to 1 --- */
const tracked = all('[data-p]');
const header = document.querySelector<HTMLElement>('.site-header')!;
const gallery = document.querySelector<HTMLElement>('.gallery');
const track = gallery?.querySelector<HTMLElement>('.track');
let travel = 0;
let lastY = scrollY;
let queued = false;

function layout() {
  if (gallery && track) {
    const pinned = innerWidth > 860 && innerHeight > 520 && !isStill();
    gallery.classList.toggle('is-pinned', pinned);
    gallery.style.height = '';
    track.style.transform = '';
    travel = pinned ? track.scrollWidth - innerWidth : 0;
    if (pinned) gallery.querySelector('.stage')!.scrollLeft = 0;
    if (pinned) gallery.style.height = `${travel + innerHeight}px`;
  }
  update();
}

function update() {
  queued = false;
  const vh = innerHeight;
  for (const el of tracked) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) continue;
    const p = el.dataset.p === 'exit' ? -r.top / r.height
      : el.dataset.p === 'read' ? (vh * 0.85 - r.top) / (r.height + vh * 0.35)
      : (vh - r.top) / (vh + r.height);
    el.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(4));
  }
  if (gallery && track && travel) {
    const p = Math.max(0, Math.min(1, -gallery.getBoundingClientRect().top / travel));
    track.style.transform = `translate3d(${-p * travel}px,0,0)`;
    gallery.style.setProperty('--g', String(p));
  }
  const y = scrollY;
  if (Math.abs(y - lastY) > 6) {
    header.classList.toggle('is-hidden', y > lastY && y > 200 && !header.contains(document.activeElement));
    lastY = y;
  }
  header.classList.toggle('is-stuck', y > 40);
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
addEventListener('resize', layout);
addEventListener('load', layout);
header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

/* --- the light changes with the section in the middle of the screen --- */
const light = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) root.dataset.theme = (e.target as HTMLElement).dataset.light!;
}, { rootMargin: '-50% 0px -50% 0px' });
all('[data-light]').forEach((el) => light.observe(el));

/* --- one-time entrances --- */
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -12% 0px' });
all('[data-reveal]').forEach((el) => reveal.observe(el));

/* --- experience: the job nearest the middle is current --- */
const jobs = all('.jobs > li');
const spot = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    jobs.forEach((j) => j.classList.toggle('is-current', j === e.target));
    const i = jobs.indexOf(e.target as HTMLElement);
    all('.trail-label').forEach((l, k) => l.classList.toggle('is-current', k === i));
  }
}, { rootMargin: '-45% 0px -50% 0px' });
jobs.forEach((j) => spot.observe(j));

/* --- pointer: hero depth and cover previews --- */
const hero = document.querySelector<HTMLElement>('.hero');
hero?.addEventListener('pointermove', (e) => {
  if (isStill() || e.pointerType === 'touch') return;
  hero.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
  hero.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
});

const covers = all<HTMLAnchorElement>('.post-list a[data-cover]');
if (covers.length && matchMedia('(hover: hover) and (min-width: 1000px)').matches) {
  const peek = document.createElement('div');
  peek.className = 'peek';
  peek.setAttribute('aria-hidden', 'true');
  document.body.append(peek);
  // fetch the covers once the list is near, so they are ready on hover
  const warm = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { new Image().src = (e.target as HTMLElement).dataset.cover!; warm.unobserve(e.target); }
  });
  for (const a of covers) {
    warm.observe(a);
    a.addEventListener('pointerenter', () => {
      const img = new Image();
      img.alt = '';
      img.src = a.dataset.cover!;
      img.decode().then(() => {
        if (!a.matches(':hover')) return;
        peek.replaceChildren(img);
        img.getBoundingClientRect(); // start the transition from the resting state
        peek.classList.add('is-on');
      }, () => {});
    });
    a.addEventListener('pointermove', (e) => { peek.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; });
    a.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
  }
}

/* --- photography --- */
all<HTMLImageElement>('img[data-effect]').forEach(bringToLife);
all<HTMLCanvasElement>('canvas[data-sketch]').forEach(mountSketch);

const box = document.querySelector<HTMLDialogElement>('.lightbox');
const shots = all<HTMLButtonElement>('.shot button');
if (box && gallery) {
  const img = box.querySelector('img')!;
  const caption = box.querySelector('p')!;
  let at = 0;
  const show = (i: number) => {
    at = (i + shots.length) % shots.length;
    const b = shots[at]!;
    img.src = b.dataset.full!;
    img.alt = b.querySelector('img')!.alt;
    caption.textContent = b.dataset.caption!;
  };
  shots.forEach((b, i) => {
    b.addEventListener('click', () => { show(i); box.showModal(); });
    // tabbing through a pinned gallery has to move the page, not the strip
    b.addEventListener('focus', () => {
      if (!travel || !b.matches(':focus-visible')) return;
      const x = b.offsetLeft + (b.offsetParent as HTMLElement).offsetLeft - innerWidth * 0.2;
      scrollTo({ top: gallery.offsetTop + Math.max(0, Math.min(travel, x)) });
    });
  });
  box.querySelector('[data-prev]')!.addEventListener('click', () => show(at - 1));
  box.querySelector('[data-next]')!.addEventListener('click', () => show(at + 1));
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
}

/* --- motion on/off --- */
const toggle = document.querySelector<HTMLButtonElement>('.motion-toggle')!;
const label = () => { toggle.setAttribute('aria-pressed', String(isStill())); toggle.title = isStill() ? 'Motion is off' : 'Motion is on'; };
toggle.addEventListener('click', () => setMotion(isStill()));
onMotionChange(() => { label(); layout(); });
label();

/* --- small-screen menu --- */
const menu = document.querySelector<HTMLDetailsElement>('.nav-small');
menu?.querySelector('nav')?.addEventListener('click', () => { menu.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary')?.focus(); } });

layout();
document.fonts.ready.then(layout);
