// A simple 3D drawing of the cube, made of flat shapes (no 3D engine needed).
//
// The cube goes from -1.5 to 1.5 on each axis, so every sticker is 1 unit wide:
//   x: left (-) to right (+)     y: bottom (-) to top (+)     z: back (-) to front (+)
// We turn the points toward the "camera", flatten them onto the screen, and
// return polygons in the order they must be drawn (far ones first).

import type { ColorName } from "@/logic/colors";
import type { FaceLetter } from "@/logic/scanSteps";

export type Vec = [number, number, number];
export type Point = [number, number]; // on the screen: x to the right, y down

// Where the camera looks from. yaw: turn around the up-down axis
// (0 = from the front, 90 = from the right). pitch: from above (+) or below (-).
export type View = { yaw: number; pitch: number };

// The direction each face looks at (from the cube's center).
export const AXES: Record<FaceLetter, Vec> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

// The normal view shows the front, right and top faces. For a turn of the
// left, bottom or back layer we look from another side, so that layer shows.
export const DEFAULT_VIEW: View = { yaw: 35, pitch: 28 };
export const VIEW_FOR_FACE: Record<FaceLetter, View> = {
  U: DEFAULT_VIEW,
  F: DEFAULT_VIEW,
  R: DEFAULT_VIEW,
  L: { yaw: -35, pitch: 28 }, // from the front left
  D: { yaw: 35, pitch: -28 }, // from below
  B: { yaw: 145, pitch: 28 }, // from the back right
};

// ---- Small vector helpers ----
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];

// Turn point p around `axis` (a unit vector) by `degrees`.
// Positive = counter-clockwise when you look at the axis tip.
export function rotate(p: Vec, axis: Vec, degrees: number): Vec {
  const t = (degrees * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const k = cross(axis, p);
  const d = dot(axis, p) * (1 - c);
  return [p[0] * c + k[0] * s + axis[0] * d, p[1] * c + k[1] * s + axis[1] * d, p[2] * c + k[2] * s + axis[2] * d];
}

// Turn a point so the camera looks at it straight on (the camera looks along -z).
export function toView(p: Vec, view: View): Vec {
  return rotate(rotate(p, [0, 1, 0], -view.yaw), [1, 0, 0], view.pitch);
}

// ---- Stickers ----

// The center of sticker `index` (0-8, row by row) of a face, in the same layout
// as our face arrays (see cubeMoves.ts): each face as you look at it from outside.
export function stickerCenter(face: FaceLetter, index: number): Vec {
  const r = Math.floor(index / 3);
  const c = index % 3;
  switch (face) {
    case "U": return [c - 1, 1.5, r - 1]; // row 0 is at the back
    case "D": return [c - 1, -1.5, 1 - r]; // row 0 is at the front
    case "F": return [c - 1, 1 - r, 1.5];
    case "B": return [1 - c, 1 - r, -1.5]; // seen from behind: column 0 is on the right
    case "R": return [1.5, 1 - r, 1 - c]; // column 0 is at the front
    case "L": return [-1.5, 1 - r, c - 1]; // column 0 is at the back
  }
}

// Is this point part of the layer that turns with `face`?
export function inLayer(p: Vec, face: FaceLetter): boolean {
  return dot(p, AXES[face]) > 0.5;
}

// ---- Drawing ----

export type Polygon = {
  points: Point[];
  color: ColorName | null; // null = the dark plastic of the cube
  light: number; // 0..1: how much light this side gets (for shading)
};

export type Turn = { face: FaceLetter; degrees: number }; // a layer turned part of the way

// Light comes from the top left, a bit toward the viewer.
const LIGHT: Vec = [-0.35, 0.8, 0.5];
const lightFor = (normal: Vec) => Math.max(0, dot(normal, LIGHT) / Math.hypot(...LIGHT));

// One of the two blocks we draw: the turning layer, or the rest of the cube.
// `min`/`max`: its size on each axis; it is turned `degrees` around `axis`.
type Block = { min: Vec; max: Vec; axis: Vec; degrees: number };

// The 6 sides of a block, each as 4 corners and the direction it faces.
function blockSides(min: Vec, max: Vec): { corners: Vec[]; normal: Vec }[] {
  const sides = [];
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3; // the two other axes
    const j = (k + 2) % 3;
    for (const side of [-1, 1]) {
      const corner = (a: number, b: number): Vec => {
        const p: Vec = [0, 0, 0];
        p[k] = side > 0 ? max[k] : min[k];
        p[i] = a;
        p[j] = b;
        return p;
      };
      const normal: Vec = [0, 0, 0];
      normal[k] = side;
      sides.push({
        normal,
        corners: [corner(min[i], min[j]), corner(max[i], min[j]), corner(max[i], max[j]), corner(min[i], max[j])],
      });
    }
  }
  return sides;
}

const STICKER = 0.4; // half the width of a sticker (the drawing adds a rounded edge)

// All the polygons of the cube, in drawing order.
export function buildScene(
  faces: Record<FaceLetter, ColorName[]>,
  view: View,
  turn?: Turn,
): Polygon[] {
  const blocks: Block[] = [];
  if (!turn) {
    blocks.push({ min: [-1.5, -1.5, -1.5], max: [1.5, 1.5, 1.5], axis: [0, 1, 0], degrees: 0 });
  } else {
    // Split the cube in two blocks: the turning layer and the other two layers.
    const axis = AXES[turn.face];
    const k = axis.findIndex((v) => v !== 0);
    const sign = axis[k];
    const layerMin: Vec = [-1.5, -1.5, -1.5];
    const layerMax: Vec = [1.5, 1.5, 1.5];
    const restMin: Vec = [-1.5, -1.5, -1.5];
    const restMax: Vec = [1.5, 1.5, 1.5];
    if (sign > 0) {
      layerMin[k] = 0.5;
      restMax[k] = 0.5;
    } else {
      layerMax[k] = -0.5;
      restMin[k] = -0.5;
    }
    const layer = { min: layerMin, max: layerMax, axis, degrees: turn.degrees };
    const rest = { min: restMin, max: restMax, axis, degrees: 0 };
    // Draw the block that is farther from the camera first.
    const layerIsNear = toView(axis, view)[2] > 0;
    blocks.push(...(layerIsNear ? [rest, layer] : [layer, rest]));
  }

  const polygons: Polygon[] = [];
  for (const block of blocks) {
    const place = (p: Vec) => toView(rotate(p, block.axis, block.degrees), view);
    const flat = (p: Vec): Point => [p[0], -p[1]];
    const inBlock = (p: Vec) =>
      p.every((v, i) => v >= block.min[i] - 0.01 && v <= block.max[i] + 0.01);

    for (const side of blockSides(block.min, block.max)) {
      const normal = place(side.normal);
      if (normal[2] <= 0.001) continue; // this side faces away from us: hidden
      const light = lightFor(normal);
      polygons.push({ points: side.corners.map((p) => flat(place(p))), color: null, light });

      // The stickers on this side (only outside sides of the cube have stickers).
      for (const face of Object.keys(AXES) as FaceLetter[]) {
        if (dot(AXES[face], side.normal) < 0.99) continue;
        for (let index = 0; index < 9; index++) {
          const center = stickerCenter(face, index);
          if (!inBlock(center)) continue;
          const k = side.normal.findIndex((v) => v !== 0);
          const a: Vec = [0, 0, 0];
          const b: Vec = [0, 0, 0];
          a[(k + 1) % 3] = STICKER;
          b[(k + 2) % 3] = STICKER;
          // The 4 corners, going around the sticker.
          const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sa, sb]) =>
            add(center, add(times(a, sa), times(b, sb))),
          );
          polygons.push({ points: corners.map((p) => flat(place(p))), color: faces[face][index], light });
        }
      }
    }
  }
  return polygons;
}

// ---- The turn arrow ----

const ARROW_RADIUS = 2.3; // just outside the corners of the layer (they are 2.12 from the axis)
const ARROW_SPAN = 120; // degrees of the circle the arrow covers

// A curved arrow around the layer, on the side that faces the camera.
// Returns the points of the curve (the head is at the last point).
export function arrowCurve(face: FaceLetter, direction: "cw" | "ccw", view: View): Point[] {
  const n = AXES[face];
  // Two directions across the layer: u, and v (a quarter turn further, counter-clockwise).
  const u: Vec = Math.abs(n[1]) === 1 ? [1, 0, 0] : [0, 1, 0];
  const v = cross(n, u);
  const center = times(n, 1); // the middle of the layer

  // The camera direction, in cube coordinates (the reverse of toView).
  const camera = rotate(rotate([0, 0, 1], [1, 0, 0], -view.pitch), [0, 1, 0], view.yaw);
  // The angle (around the layer) that faces the camera most.
  const middle = (Math.atan2(dot(camera, v), dot(camera, u)) * 180) / Math.PI;

  // Clockwise (looking at the face) = the negative direction around the axis.
  const sign = direction === "cw" ? -1 : 1;
  const points: Point[] = [];
  for (let step = 0; step <= 24; step++) {
    const angle = ((middle - (sign * ARROW_SPAN) / 2 + (sign * ARROW_SPAN * step) / 24) * Math.PI) / 180;
    const p = add(center, add(times(u, ARROW_RADIUS * Math.cos(angle)), times(v, ARROW_RADIUS * Math.sin(angle))));
    const s = toView(p, view);
    points.push([s[0], -s[1]]);
  }
  return points;
}

// The 3 corners of the arrow head at the end of the curve.
export function arrowHead(curve: Point[], length = 0.55, width = 0.38): Point[] {
  const [x1, y1] = curve[curve.length - 2];
  const [x2, y2] = curve[curve.length - 1];
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const dx = (x2 - x1) / d; // the way the arrow points
  const dy = (y2 - y1) / d;
  return [
    [x2 + dy * width, y2 - dx * width],
    [x2 - dy * width, y2 + dx * width],
    [x2 + dx * length, y2 + dy * length],
  ];
}

// Mix two views (t from 0 to 1), taking the short way around.
export function mixViews(from: View, to: View, t: number): View {
  let yawChange = to.yaw - from.yaw;
  if (yawChange > 180) yawChange -= 360;
  if (yawChange < -180) yawChange += 360;
  return { yaw: from.yaw + yawChange * t, pitch: from.pitch + (to.pitch - from.pitch) * t };
}
