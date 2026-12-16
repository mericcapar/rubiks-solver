// Port of src/color_detector.py: color guessing and the final
// "nearest center" classification. No UI code here.

export type ColorName = "white" | "red" | "orange" | "yellow" | "green" | "blue";

// One color as [red, green, blue], each 0 to 255.
// (The Python code used OpenCV's [blue, green, red] order; here we use RGB.)
export type RGB = [number, number, number];

// The one-letter names used by CUBE_COLORS in components/CubeFace.tsx.
export const COLOR_LETTER: Record<ColorName, string> = {
  white: "W",
  red: "R",
  orange: "O",
  yellow: "Y",
  green: "G",
  blue: "B",
};

// RGB -> HSV with the same value ranges as OpenCV's 8-bit images:
// H 0-179 (degrees / 2), S 0-255, V 0-255.
export function rgbToHsv([r, g, b]: RGB): [number, number, number] {
  // Python did np.uint8(...) on the average color, which cuts off the decimals.
  r = Math.floor(r);
  g = Math.floor(g);
  b = Math.floor(b);

  const v = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const diff = v - min;
  const s = v === 0 ? 0 : (diff * 255) / v;

  let h = 0;
  if (diff !== 0) {
    if (v === r) h = (60 * (g - b)) / diff;
    else if (v === g) h = 120 + (60 * (b - r)) / diff;
    else h = 240 + (60 * (r - g)) / diff;
    if (h < 0) h += 360;
  }
  return [Math.round(h / 2), Math.round(s), v];
}

// Same thresholds as classify_color() in Python.
export function classifyColor(rgb: RGB): ColorName {
  const [h, s, v] = rgbToHsv(rgb);

  if (s < 60 && v > 120) return "white";
  if (h < 8 || h > 165) return "red";
  if (h < 22) return "orange";
  if (h < 38) return "yellow";
  if (h < 85) return "green";
  if (h < 135) return "blue";
  return "red";
}

// RGB -> LAB, like OpenCV's float BGR2LAB (sRGB, D65 white).
// In LAB, the distance between two colors matches how different they look to people.
export function rgbToLab(rgb: RGB): [number, number, number] {
  // 1) Undo the sRGB gamma, so values are "linear light" from 0 to 1.
  const [r, g, b] = rgb.map((c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });

  // 2) Linear RGB -> XYZ, divided by the white point (same numbers as OpenCV).
  const x = (0.412453 * r + 0.35758 * g + 0.180423 * b) / 0.950456;
  const y = 0.212671 * r + 0.71516 * g + 0.072169 * b;
  const z = (0.019334 * r + 0.119193 * g + 0.950227 * b) / 1.088754;

  // 3) XYZ -> LAB.
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const L = y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  return [L, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function distance(a: number[], b: number[]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// Give every sticker the color name of the center it looks most like.
//   rawFaces:    { F: [9 RGB colors], R: [...], ... }
//   centerNames: { F: "green", R: "red", ... }
// The 6 centers were seen under the same light as the other stickers,
// so comparing against them works better than fixed HSV ranges.
export function classifyByCenters<Face extends string>(
  rawFaces: Record<Face, RGB[]>,
  centerNames: Record<Face, ColorName>,
): Record<Face, ColorName[]> {
  const faces = Object.keys(rawFaces) as Face[];

  // The LAB color of each center sticker (index 4 is the middle of the face).
  const centers = faces.map((face) => ({
    name: centerNames[face],
    lab: rgbToLab(rawFaces[face][4]),
  }));

  const result = {} as Record<Face, ColorName[]>;
  for (const face of faces) {
    result[face] = rawFaces[face].map((rgb) => {
      const lab = rgbToLab(rgb);
      // Find the center with the smallest distance to this sticker.
      let best = centers[0];
      for (const center of centers) {
        if (distance(lab, center.lab) < distance(lab, best.lab)) best = center;
      }
      return best.name;
    });
  }
  return result;
}
