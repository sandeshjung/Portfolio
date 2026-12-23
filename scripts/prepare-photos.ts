/**
 * Grade the originals in photography/ for the web:  npm run photos
 * Colour, contrast and a soft vignette only. Metadata, GPS included, is dropped.
 * Also builds the hero and contact scenes from two of the photos.
 */
import sharp from 'sharp';
import { photos, type Photo } from '../src/data/photos.ts';

const OUT = 'src/assets/photos';
const EDGE = 2000;

async function grade(input: string | Buffer, g: Photo['grade'] = {}) {
  const c = g.contrast ?? 1;
  const base = await sharp(input).rotate().toColourspace('srgb')
    .modulate({ saturation: g.saturation ?? 1, brightness: g.brightness ?? 1 })
    .linear(c, 118 * (1 - c)).toBuffer({ resolveWithObject: true });
  const { width, height } = base.info;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity="${g.vignette ?? 0}"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#v)"/></svg>`;
  return sharp(base.data).composite([{ input: Buffer.from(svg) }]);
}

for (const p of photos) {
  const small = await sharp(`photography/${p.file}`).rotate().resize(EDGE, EDGE, { fit: 'inside', withoutEnlargement: true }).toBuffer();
  await (await grade(small, p.grade)).jpeg({ quality: 84, mozjpeg: true }).toFile(`${OUT}/${p.id}.jpg`);
}

// Contact scene: the sunrise over the clouds.
const dawn = await sharp('photography/IMG_8809.JPG').rotate().resize(2400).extract({ left: 0, top: 0, width: 2400, height: 1230 }).toBuffer();
await (await grade(dawn, { saturation: 1.25, contrast: 1.06, brightness: 1.05 })).jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/scene-sunrise.jpg`);

// Hero scene: the Milky Way photo above the lamp-lit group, plus the mountain
// cut out along its ridge so the name can stand behind it.
const night = await sharp('photography/DSC05498-2.JPG').rotate()
  .extract({ left: 0, top: 700, width: 3991, height: 3750 }).resize(2200).toBuffer();
const full = await (await grade(night, { saturation: 1.15, contrast: 1.08 })).png().toBuffer();
const { width: W = 0, height: H = 0 } = await sharp(full).metadata();

// Find the ridge: the left-to-right path with the strongest sky/mountain edge,
// kept close to a rough hand trace (snow and glowing sky look alike in places).
const TRACE = [[0, 566], [60, 560], [75, 550], [110, 541], [150, 533], [180, 524], [222, 517], [250, 513], [275, 500], [295, 487], [320, 473], [340, 461], [365, 453], [391, 446], [420, 458], [440, 464], [455, 478], [475, 497], [492, 512], [520, 519], [545, 524], [562, 529], [580, 515], [600, 517], [625, 530], [650, 556], [680, 590], [700, 612], [722, 632], [750, 637], [775, 652], [785, 657], [800, 650]] as const; // on an 800px-wide copy
const w = 440;
const h = Math.round(H * w / W);
const px = await sharp(full).resize(w, h).blur(2.2).removeAlpha().raw().toBuffer();
const warm = (x: number, y: number) => { const i = (y * w + x) * 3; return px[i]! + 0.5 * px[i + 1]! - 0.5 * px[i + 2]!; };
const traced = (x: number) => {
  const X = x * 800 / w;
  const i = Math.max(1, TRACE.findIndex(([tx]) => tx >= X));
  const [ax, ay] = TRACE[i - 1]!;
  const [bx, by] = TRACE[i]!;
  return (ay + (by - ay) * (X - ax) / (bx - ax)) * w / 800;
};
const cost = (x: number, y: number) => {
  let above = 0;
  let below = 0;
  for (let k = 1; k <= 7; k++) { above += warm(x, y - k); below += warm(x, y + k); }
  return -(above - below) / 7;
};
const best: Float64Array[] = [];
const from: Int16Array[] = [];
for (let x = 0; x < w; x++) {
  const b = new Float64Array(h).fill(Infinity);
  const f = new Int16Array(h);
  for (let y = Math.round(traced(x)) - 4; y <= traced(x) + 4; y++) {
    if (x === 0) { b[y] = cost(x, y); continue; }
    for (let d = -3; d <= 3; d++) {
      const v = (best[x - 1]![y + d] ?? Infinity) + Math.abs(d) * 1.2;
      if (v < b[y]!) { b[y] = v; f[y] = y + d; }
    }
    b[y]! += cost(x, y);
  }
  best.push(b); from.push(f);
}
let y = best[w - 1]!.indexOf(Math.min(...best[w - 1]!));
const ridge: number[] = [];
for (let x = w - 1; x >= 0; x--) { ridge[x] = y; y = from[x]![y]!; }
const s = W / w;
const outline = ridge.map((v, x) => `${((x + 0.5) * s).toFixed(1)},${((v + 0.5) * s).toFixed(1)}`).join(' ');
const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><polygon points="0,${H} 0,${ridge[0]! * s} ${outline} ${W},${ridge[w - 1]! * s} ${W},${H}" fill="#fff"/></svg>`)).blur(1.6).extractChannel('alpha').toBuffer();
await sharp(full).jpeg({ quality: 78, mozjpeg: true }).toFile(`${OUT}/scene-night.jpg`);
const rgb = await sharp(full).removeAlpha().png().toBuffer();
await sharp(rgb).joinChannel(mask).webp({ quality: 80, alphaQuality: 90 }).toFile(`${OUT}/scene-ridge.webp`);
console.log(`${photos.length} photos and 3 scene layers written to ${OUT}`);
