// Port of src/grid.py and get_average_color() from src/color_detector.py.
// No UI code here.

import type { RGB } from "@/logic/colors";

export type Size = { width: number; height: number };
export type Rect = { originX: number; originY: number; width: number; height: number };

// The centers of the 9 stickers inside a square of `size` pixels,
// row by row (top-left first), like get_grid_points() in Python.
export function getGridPoints(size: number): [number, number][] {
  const cell = size / 3;
  const points: [number, number][] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      points.push([(col + 0.5) * cell, (row + 0.5) * cell]);
    }
  }
  return points;
}

// The average color of a small square around (x, y), like get_average_color()
// in Python, plus its "spread": how much the pixels differ from the average
// (0 = one flat color, a big number = mixed colors, so probably not one sticker).
// `pixels` is RGBA data: 4 numbers per pixel, row by row.
export function getRegionColor(
  pixels: Uint8Array,
  imageWidth: number,
  imageHeight: number,
  x: number,
  y: number,
  half: number,
): { rgb: RGB; spread: number } {
  const x0 = Math.max(0, Math.round(x - half));
  const x1 = Math.min(imageWidth, Math.round(x + half));
  const y0 = Math.max(0, Math.round(y - half));
  const y1 = Math.min(imageHeight, Math.round(y + half));

  const sum = [0, 0, 0];
  const squares = [0, 0, 0];
  let count = 0;
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const i = (py * imageWidth + px) * 4;
      for (let c = 0; c < 3; c++) {
        sum[c] += pixels[i + c];
        squares[c] += pixels[i + c] * pixels[i + c];
      }
      count++;
    }
  }
  if (count === 0) return { rgb: [0, 0, 0], spread: 255 };

  const mean = sum.map((s) => s / count) as RGB;
  // Standard deviation of each channel, then the average of the 3.
  const spread =
    [0, 1, 2]
      .map((c) => Math.sqrt(Math.max(0, squares[c] / count - mean[c] * mean[c])))
      .reduce((a, b) => a + b, 0) / 3;
  return { rgb: mean, spread };
}

// Where is the on-screen guide square inside the photo?
//
// The camera preview fills its view like "cover": the photo is scaled up
// until it fills the view, and the extra part is cut off equally on both
// sides. The guide square is in the middle of the view, so it is also in
// the middle of the photo; we only need the scale to know its size.
export function guideRectInPhoto(view: Size, guideSize: number, photo: Size): Rect {
  const scale = Math.max(view.width / photo.width, view.height / photo.height);
  const side = Math.min(guideSize / scale, photo.width, photo.height);
  return {
    originX: Math.round((photo.width - side) / 2),
    originY: Math.round((photo.height - side) / 2),
    width: Math.floor(side),
    height: Math.floor(side),
  };
}
