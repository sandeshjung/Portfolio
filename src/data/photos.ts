/**
 * Photography section, in display order. `file` is the original in photography/;
 * `npm run photos` grades it into src/assets/photos/<id>.jpg with all metadata removed.
 *
 * effect: how the photo moves. `area` is the moving part as [top, bottom], 0–1.
 */
export type Effect = 'stars' | 'fog' | 'rays' | 'water' | 'clouds' | 'none';

export interface Photo {
  id: string; file: string; title: string; alt: string; meta?: string;
  effect: Effect; area?: [number, number]; light?: [number, number];
  grade?: { saturation?: number; brightness?: number; contrast?: number; vignette?: number };
}

export const photos: Photo[] = [
  { id: 'milky-way', file: 'DSC05498-2.JPG', title: 'Milky Way over base camp', alt: 'The Milky Way above a dark snow-covered peak, with a small group of trekkers lit by lamps below', meta: 'November 2026', effect: 'stars', area: [0, 0.5], grade: { saturation: 1.12, contrast: 1.06, vignette: 0.3 } },
  { id: 'two-trekkers', file: 'DSC05109.jpg', title: 'Almost there', alt: 'Two trekkers with green packs walking towards a huge sunlit snow peak', meta: 'November 2026', effect: 'clouds', area: [0, 0.3], grade: { saturation: 1.08, contrast: 1.05, vignette: 0.18 } },
  { id: 'forest-light', file: 'DSC03347.jpg', title: 'Walking into the light', alt: 'A lone figure on a tree-lined path under shafts of morning sun', meta: 'April 2026', effect: 'rays', light: [0.57, 0.42], grade: { saturation: 1.06, brightness: 1.06, contrast: 1.05, vignette: 0.25 } },
  { id: 'porter', file: 'DSC04789.JPG', title: 'Under Machapuchare', alt: 'A person carrying a loaded basket along a rocky trail beneath a sharp snow-covered summit', meta: 'November 2026', effect: 'none', grade: { saturation: 1.1, contrast: 1.1, vignette: 0.2 } },
  { id: 'valley', file: 'DSC04983.JPG', title: 'The valley opens', alt: 'Sunlight falling across a deep mountain valley with a thin trail along the slope', meta: 'November 2026', effect: 'rays', light: [0.12, -0.15], grade: { saturation: 1.08, contrast: 1.05, vignette: 0.22 } },
  { id: 'temple', file: 'A75C9F3D-88D7-4341-905F-B152118B982B.jpg', title: 'Terracotta', alt: 'A carved terracotta temple tower against a clear blue sky, with birds in flight', effect: 'none', grade: { saturation: 1.05, contrast: 1.06, vignette: 0.15 } },
  { id: 'paint-shop', file: '85af55dd-8521-4f02-a063-f726e9375dd0.jpg', title: 'Mountains for sale', alt: 'A passer-by blurred in motion in front of a lit shop full of mountain paintings', effect: 'none', grade: { saturation: 1.05, contrast: 1.06, vignette: 0.25 } },
  { id: 'river', file: 'DSC01381.jpg', title: 'Local resident', alt: 'A horned animal sitting in dry grass beside a fast white river', meta: 'October 2025', effect: 'water', area: [0.43, 0.6], grade: { saturation: 1.05, contrast: 1.08, vignette: 0.25 } },
  { id: 'blue-peak', file: 'DSC04737.JPG', title: 'First light on the fishtail', alt: 'The tip of a snow peak catching the first sun above a dark ridge, framed by bare branches', meta: 'November 2026', effect: 'none', grade: { saturation: 1.12, contrast: 1.08, vignette: 0.2 } },
  { id: 'alley', file: 'IMG_3354.jpg', title: 'Old market', alt: 'Sun breaking over a narrow street of tall buildings packed with people', meta: 'November 2024', effect: 'rays', light: [0.42, 0.03], grade: { saturation: 1.1, brightness: 1.08, contrast: 1.04 } },
  { id: 'golden-fog', file: 'IMG_8823.jpg', title: 'Above it all', alt: 'A low sun over a golden sea of fog, with people on a clifftop viewpoint', meta: 'December 2025', effect: 'fog', area: [0.38, 0.8], grade: { saturation: 1.05, contrast: 1.08, vignette: 0.15 } },
];
