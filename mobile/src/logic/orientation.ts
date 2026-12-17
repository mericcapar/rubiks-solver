// Work out how each scanned face was turned.
//
// The user may hold a face any way up, so each face can be off by
// 0, 1, 2 or 3 quarter turns. We try all 4^6 = 4096 combinations and keep
// the ones that give a real cube: every corner and edge piece exists
// exactly once, and the cube could be solved (no twisted corner, no
// flipped edge, no single swap).

import { type Faces, goodPieces, isSolvable, type Spot } from "@/logic/pieces";
import { FACE_ORDER, type FaceLetter } from "@/logic/scanSteps";

export type OrientationResult = {
  status: "ok" | "unsure" | "invalid";
  rotations: Record<FaceLetter, number>; // clockwise quarter turns to apply to each face
  checkFaces: FaceLetter[]; // faces the user should check (empty when "ok")
};

// Turn the 9 stickers of a face clockwise, `times` times.
// Same as rotate_face_clockwise() in src/cube_moves.py.
export function rotateFace<T>(stickers: T[], times: number): T[] {
  let result = stickers;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) {
    const s = result;
    result = [s[6], s[3], s[0], s[7], s[4], s[1], s[8], s[5], s[2]];
  }
  return result;
}

function rotateAll(faces: Faces, rotations: Record<FaceLetter, number>): Faces {
  const result = {} as Faces;
  for (const face of FACE_ORDER) result[face] = rotateFace(faces[face], rotations[face]);
  return result;
}

export function findOrientation(faces: Faces): OrientationResult {
  const fits: { rotations: Record<FaceLetter, number>; key: string; cube: Faces }[] = [];
  let best = { good: -1, rotations: {} as Record<FaceLetter, number>, badSpots: [] as Spot[] };

  for (let combo = 0; combo < 4 ** 6; combo++) {
    // combo is a 6-digit number in base 4: one digit (0-3) per face.
    const rotations = {} as Record<FaceLetter, number>;
    FACE_ORDER.forEach((face, i) => (rotations[face] = Math.floor(combo / 4 ** i) % 4));
    const cube = rotateAll(faces, rotations);

    const { good, badSpots } = goodPieces(cube);
    if (good > best.good) best = { good, rotations, badSpots };

    if (good === 20 && isSolvable(cube)) {
      // Different turns can give the same cube (for example, a one-color face).
      const key = FACE_ORDER.map((f) => cube[f].join(",")).join("|");
      if (!fits.some((fit) => fit.key === key)) fits.push({ rotations, key, cube });
    }
  }

  if (fits.length === 1) {
    return { status: "ok", rotations: fits[0].rotations, checkFaces: [] };
  }
  if (fits.length > 1) {
    // More than one cube fits: ask the user to check the faces that differ.
    const differ = FACE_ORDER.filter((face) =>
      fits.some((fit) => fit.cube[face].join() !== fits[0].cube[face].join()),
    );
    return { status: "unsure", rotations: fits[0].rotations, checkFaces: differ };
  }
  // Nothing fits: some colors were read wrong. Point at the faces of the bad pieces.
  const bad = new Set(best.badSpots.map(([face]) => face));
  return { status: "invalid", rotations: best.rotations, checkFaces: FACE_ORDER.filter((f) => bad.has(f)) };
}
