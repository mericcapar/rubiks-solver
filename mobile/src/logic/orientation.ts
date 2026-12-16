// Work out how each scanned face was turned.
//
// The user may hold a face any way up, so each face can be off by
// 0, 1, 2 or 3 quarter turns. We try all 4^6 = 4096 combinations and keep
// the ones that give a real cube: every corner and edge piece exists
// exactly once, and the cube could be solved (no twisted corner, no
// flipped edge, no single swap).

import type { ColorName } from "@/logic/colors";
import { CENTER_NAMES, FACE_ORDER, type FaceLetter } from "@/logic/scanSteps";

type Faces = Record<FaceLetter, ColorName[]>;
type Spot = [FaceLetter, number]; // a sticker: face + index 0-8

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

// The stickers of the 8 corners and 12 edges, in kociemba's order.
// The first sticker of each corner is on the U or D face.
const CORNERS: Spot[][] = [
  [["U", 8], ["R", 0], ["F", 2]], // URF
  [["U", 6], ["F", 0], ["L", 2]], // UFL
  [["U", 0], ["L", 0], ["B", 2]], // ULB
  [["U", 2], ["B", 0], ["R", 2]], // UBR
  [["D", 2], ["F", 8], ["R", 6]], // DFR
  [["D", 0], ["L", 8], ["F", 6]], // DLF
  [["D", 6], ["B", 8], ["L", 6]], // DBL
  [["D", 8], ["R", 8], ["B", 6]], // DRB
];
const EDGES: Spot[][] = [
  [["U", 5], ["R", 1]], // UR
  [["U", 7], ["F", 1]], // UF
  [["U", 3], ["L", 1]], // UL
  [["U", 1], ["B", 1]], // UB
  [["D", 5], ["R", 7]], // DR
  [["D", 1], ["F", 7]], // DF
  [["D", 3], ["L", 7]], // DL
  [["D", 7], ["B", 7]], // DB
  [["F", 5], ["R", 3]], // FR
  [["F", 3], ["L", 5]], // FL
  [["B", 5], ["L", 3]], // BL
  [["B", 3], ["R", 5]], // BR
];

// The colors each piece has on a solved cube.
const colorsOf = (spots: Spot[]) => spots.map(([face]) => CENTER_NAMES[face]);
const CORNER_COLORS = CORNERS.map(colorsOf);
const EDGE_COLORS = EDGES.map(colorsOf);
const UP = CENTER_NAMES.U;
const DOWN = CENTER_NAMES.D;

// Read the cube into pieces, like kociemba's toCubieCube().
// Returns which piece sits in each place (-1 = not a real piece) and how it is turned.
function readPieces(faces: Faces) {
  const corners = CORNERS.map((spots) => {
    const colors = spots.map(([face, i]) => faces[face][i]);
    const twist = colors.findIndex((c) => c === UP || c === DOWN);
    if (twist === -1) return { piece: -1, twist: 0, spots };
    const c1 = colors[(twist + 1) % 3];
    const c2 = colors[(twist + 2) % 3];
    const piece = CORNER_COLORS.findIndex((p) => p[0] === colors[twist] && p[1] === c1 && p[2] === c2);
    return { piece, twist, spots };
  });
  const edges = EDGES.map((spots) => {
    const [a, b] = spots.map(([face, i]) => faces[face][i]);
    let piece = EDGE_COLORS.findIndex((p) => p[0] === a && p[1] === b);
    let flip = 0;
    if (piece === -1) {
      piece = EDGE_COLORS.findIndex((p) => p[0] === b && p[1] === a);
      flip = 1;
    }
    return { piece, flip, spots };
  });
  return { corners, edges };
}

// Is a list of piece numbers a "permutation" with an even number of swaps?
function isEven(pieces: number[]): boolean {
  let swaps = 0;
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i] > pieces[j]) swaps++;
  }
  return swaps % 2 === 0;
}

// How many pieces are real and found only once (20 = all of them).
function goodPieces(faces: Faces) {
  const { corners, edges } = readPieces(faces);
  const count = (ids: number[], id: number) => ids.filter((x) => x === id).length;
  const cornerIds = corners.map((c) => c.piece);
  const edgeIds = edges.map((e) => e.piece);
  const badSpots: Spot[] = [];
  let good = 0;
  for (const c of corners) {
    if (c.piece !== -1 && count(cornerIds, c.piece) === 1) good++;
    else badSpots.push(...c.spots);
  }
  for (const e of edges) {
    if (e.piece !== -1 && count(edgeIds, e.piece) === 1) good++;
    else badSpots.push(...e.spots);
  }
  return { good, badSpots, corners, edges, cornerIds, edgeIds };
}

// Could this cube really be solved?
export function isSolvable(faces: Faces): boolean {
  const { good, corners, edges, cornerIds, edgeIds } = goodPieces(faces);
  if (good !== 20) return false;
  const twist = corners.reduce((sum, c) => sum + c.twist, 0);
  const flip = edges.reduce((sum, e) => sum + e.flip, 0);
  return twist % 3 === 0 && flip % 2 === 0 && isEven(cornerIds) === isEven(edgeIds);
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
