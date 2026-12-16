// Decide when to take the photo by ourselves: the cube fills the grid
// and the picture stays steady for about 1 second. No UI code here.

import { classifyColor, type ColorName, type RGB, rgbToHsv, rgbToLab } from "@/logic/colors";

// One look through the camera: the 9 sticker colors, and how even each
// sticker area is (0 = one flat color; a big number = mixed colors).
export type Sample = { rgb: RGB[]; spread: number[] };

// Numbers to tune if auto-capture is too eager or too slow.
const SPREAD_MAX = 22; // a sticker area more mixed than this is not a sticker
const STEADY_DIFF = 14; // stickers changing less than this (LAB distance) count as "not moving"
export const HOLD_MS = 900; // how long the picture must stay steady
const SAME_CENTER = 20; // a center this close to a scanned center is that same face
const SOLID_FACE = 12; // if all 9 stickers are this close, the face is one color

const labDistance = (a: RGB, b: RGB) => {
  const x = rgbToLab(a);
  const y = rgbToLab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

// A cube sticker is a bright white, or a strong color. A gray wall or a dark
// shadow is not (so the background next to a too-small cube doesn't count).
const WHITE_MIN = 140; // a white sticker is at least this bright (0-255)
function isCubeColor(rgb: RGB): boolean {
  const [, s, v] = rgbToHsv(rgb);
  return (s < 60 && v > WHITE_MIN) || (s >= 80 && v >= 60);
}

// Does the grid look like it is filled with one cube face?
export function looksLikeFace(sample: Sample): boolean {
  return sample.spread.every((s) => s <= SPREAD_MAX) && sample.rgb.every(isCubeColor);
}

// A face where all 9 stickers have the same color. A white wall looks just
// like a white face, so we never take these by ourselves (the shutter button still works).
export function isSolidFace(sample: Sample): boolean {
  return sample.rgb.every((rgb) => labDistance(rgb, sample.rgb[4]) < SOLID_FACE);
}

// Did the picture stay (almost) the same?
export function sameSample(a: Sample, b: Sample): boolean {
  return a.rgb.every((rgb, i) => labDistance(rgb, b.rgb[i]) < STEADY_DIFF);
}

// The steady samples so far, and when the steady time started.
export type Steady = { samples: Sample[]; since: number } | null;

// Add a new sample. Moving or not a face: start again.
export function trackSteady(steady: Steady, sample: Sample, now: number): Steady {
  if (steady && sameSample(steady.samples[steady.samples.length - 1], sample)) {
    return { samples: [...steady.samples, sample].slice(-6), since: steady.since };
  }
  return { samples: [sample], since: now };
}

// 0 = just started, 1 = steady long enough: take it.
export function steadyProgress(steady: Steady, now: number): number {
  return steady ? Math.min(1, (now - steady.since) / HOLD_MS) : 0;
}

// The average of the steady samples: less noise than one photo.
export function averageSample(samples: Sample[]): Sample {
  const avg = (pick: (s: Sample) => number) => samples.reduce((sum, s) => sum + pick(s), 0) / samples.length;
  return {
    rgb: samples[0].rgb.map((_, i) => [0, 1, 2].map((c) => avg((s) => s.rgb[i][c])) as RGB),
    spread: samples[0].spread.map((_, i) => avg((s) => s.spread[i])),
  };
}

// Typical sticker colors, used when the color guess points at a face we already have.
const TYPICAL: Record<ColorName, RGB> = {
  white: [235, 235, 235],
  yellow: [255, 213, 0],
  red: [196, 30, 58],
  orange: [255, 88, 0],
  green: [0, 158, 96],
  blue: [0, 81, 186],
};

// Which face is this, from its center color?
//   scanned: the center color we measured for each face already scanned.
export function detectFace(
  center: RGB,
  scanned: Partial<Record<ColorName, RGB>>,
): { color: ColorName; already: boolean } {
  // 1) Looks just like a center we already have: it's that face again.
  let closest: ColorName | null = null;
  let closestDistance = SAME_CENTER;
  for (const [name, rgb] of Object.entries(scanned) as [ColorName, RGB][]) {
    const d = labDistance(center, rgb);
    if (d < closestDistance) {
      closest = name;
      closestDistance = d;
    }
  }
  if (closest) return { color: closest, already: true };

  // 2) The usual color guess, if that face is still missing.
  const guess = classifyColor(center);
  if (!scanned[guess]) return { color: guess, already: false };

  // 3) The guess is a face we have, but the center looks different
  //    (for example orange that looked red): take the closest missing color.
  const missing = (Object.keys(TYPICAL) as ColorName[]).filter((c) => !scanned[c]);
  if (missing.length === 0) return { color: guess, already: true };
  missing.sort((a, b) => labDistance(center, TYPICAL[a]) - labDistance(center, TYPICAL[b]));
  return { color: missing[0], already: false };
}
