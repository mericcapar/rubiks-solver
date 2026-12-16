// Which way to turn the cube after each scan.
//
// We don't know how the user holds the cube, only which faces they scanned
// and in what order. We use opposite faces (white-yellow, green-blue,
// red-orange): the first two scans show the "ring" of 4 side faces, and
// turning the same way keeps going around that ring. Then the last two
// faces are on top and bottom: tilt.

import type { ColorName } from "@/logic/colors";

export const OPPOSITE: Record<ColorName, ColorName> = {
  white: "yellow",
  yellow: "white",
  green: "blue",
  blue: "green",
  red: "orange",
  orange: "red",
};

export const ALL_COLORS: ColorName[] = ["green", "red", "blue", "orange", "white", "yellow"];

// left: turn the whole cube so its LEFT side comes to the front (right: the
// RIGHT side comes to the front); tilt: top or bottom comes to the front;
// tilt2: tilt twice (show the opposite face); any: we can't tell, just show a new face.
export type HintKind = "left" | "right" | "tilt" | "tilt2" | "any";
export type Hint = { kind: HintKind; target: ColorName | null }; // target: the face that will appear, if we know it

// order: the colors scanned, first to last. Returns null when all 6 are done.
export function nextHint(order: ColorName[]): Hint | null {
  const missing = ALL_COLORS.filter((c) => !order.includes(c));
  if (missing.length === 0) return null;
  const last = order[order.length - 1];
  if (!last) return { kind: "any", target: null };
  if (order.length === 1) return { kind: "left", target: null };

  // The ring of 4 side faces, from the first two scans (only if they are neighbors).
  const [first, second] = order;
  if (OPPOSITE[first] === second) return { kind: "any", target: null };
  const ring = [first, second, OPPOSITE[first], OPPOSITE[second]];
  const sides = ALL_COLORS.filter((c) => !ring.includes(c)); // top and bottom
  const missingSides = sides.filter((c) => missing.includes(c));

  if (ring.includes(last)) {
    const i = ring.indexOf(last);
    const left = ring[(i + 1) % 4]; // turning left again shows the next ring face
    const right = ring[(i + 3) % 4];
    if (missing.includes(left)) return { kind: "left", target: left };
    if (missing.includes(right)) return { kind: "right", target: right };
    if (missingSides.length > 0) {
      return { kind: "tilt", target: missingSides.length === 1 ? missingSides[0] : null };
    }
    return { kind: "any", target: null }; // only the ring face opposite is missing
  }

  // The last scan was the top or bottom face.
  if (missing.includes(OPPOSITE[last])) return { kind: "tilt2", target: OPPOSITE[last] };
  const missingRing = ring.filter((c) => missing.includes(c));
  return { kind: "tilt", target: missingRing.length === 1 ? missingRing[0] : null };
}

const NAME = (c: ColorName) => c.toUpperCase();

// The sentence shown with the animation.
export function hintText(hint: Hint): string {
  const show = hint.target ? ` to show ${NAME(hint.target)}` : "";
  switch (hint.kind) {
    case "left":
      return `Turn the cube left${show}`;
    case "right":
      return `Turn the cube right${show}`;
    case "tilt":
      return hint.target ? `Tilt the cube up or down${show}` : "Tilt the cube up or down";
    case "tilt2":
      return `Tilt the cube over twice${show}`;
    default:
      return "Show a face you haven't scanned";
  }
}
