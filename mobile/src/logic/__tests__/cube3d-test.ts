import {
  arrowCurve,
  AXES,
  inLayer,
  rotate,
  stickerCenter,
  toView,
  VIEW_FOR_FACE,
  type Vec,
} from "@/logic/cube3d";
import { applyMove } from "@/logic/cubeMoves";
import { FACE_ORDER, type FaceLetter } from "@/logic/scanSteps";

// Every sticker gets its own name, like "R5", so we can follow where it goes.
const named = () =>
  Object.fromEntries(FACE_ORDER.map((f) => [f, [...Array(9)].map((_, i) => `${f}${i}`)])) as Record<
    FaceLetter,
    string[]
  >;

const same = (a: Vec, b: Vec) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

// Turn a layer in 3D (clockwise = -90 degrees) and read the faces back.
function turnIn3D(faces: Record<FaceLetter, string[]>, face: FaceLetter) {
  const result = named();
  for (const f of FACE_ORDER) result[f] = [...faces[f]];
  for (const f of FACE_ORDER) {
    for (let i = 0; i < 9; i++) {
      const p = stickerCenter(f, i);
      if (!inLayer(p, face)) continue;
      const moved = rotate(p, AXES[face], -90);
      // Find which sticker spot it landed on.
      const to = FACE_ORDER.flatMap((g) => [...Array(9)].map((_, j) => [g, j] as const)).find(([g, j]) =>
        same(stickerCenter(g, j), moved),
      );
      if (!to) throw new Error(`no spot for ${f}${i}`);
      result[to[0]][to[1]] = faces[f][i];
    }
  }
  return result;
}

describe("3D cube", () => {
  it.each(FACE_ORDER)("turning %s in 3D matches the cube moves", (face) => {
    expect(turnIn3D(named(), face)).toEqual(applyMove(named(), face));
  });

  it.each(FACE_ORDER)("shows the %s face when that layer turns", (face) => {
    // The face points toward the camera (z > 0 after turning toward the view).
    expect(toView(AXES[face], VIEW_FOR_FACE[face])[2]).toBeGreaterThan(0.3);
  });

  it.each(FACE_ORDER)("points the %s arrow the way the layer turns", (face) => {
    for (const direction of ["cw", "ccw"] as const) {
      const view = VIEW_FOR_FACE[face];
      const curve = arrowCurve(face, direction, view);
      const mid = curve[12];
      const tangent = [curve[13][0] - curve[11][0], curve[13][1] - curve[11][1]];

      // The layer sticker that looks closest to the middle of the arrow...
      const screen = (p: Vec) => {
        const s = toView(p, view);
        return [s[0], -s[1]];
      };
      let best: Vec | null = null;
      let bestDistance = Infinity;
      for (const f of FACE_ORDER) {
        for (let i = 0; i < 9; i++) {
          const p = stickerCenter(f, i);
          if (!inLayer(p, face) || toView(p, view)[2] < 0) continue;
          const [x, y] = screen(p);
          const d = Math.hypot(x - mid[0], y - mid[1]);
          if (d < bestDistance) [best, bestDistance] = [p, d];
        }
      }
      // ...moves on the screen the same way as the arrow when the layer turns a little.
      const degrees = direction === "cw" ? -5 : 5;
      const [x1, y1] = screen(best!);
      const [x2, y2] = screen(rotate(best!, AXES[face], degrees));
      expect((x2 - x1) * tangent[0] + (y2 - y1) * tangent[1]).toBeGreaterThan(0);
    }
  });
});
