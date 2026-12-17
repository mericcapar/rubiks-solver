// Read a cube's stickers as pieces (8 corners, 12 edges) and check that
// a real cube could look like this. Used by orientation.ts (while scanning)
// and solver.ts (before solving).

import type { ColorName } from "@/logic/colors";
import { CENTER_NAMES, type FaceLetter } from "@/logic/scanSteps";

export type Faces = Record<FaceLetter, ColorName[]>;
export type Spot = [FaceLetter, number]; // a sticker: face + index 0-8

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

// How many pieces are real and found only once (20 = all of them),
// and the stickers of the pieces that are not.
export function goodPieces(faces: Faces) {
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

// What is wrong with this cube, if anything:
// - "pieces": a corner or edge has impossible colors, or shows up twice
// - "twist":  a corner is turned in place (a real cube can't do that)
// - "flip":   an edge is flipped in place
// - "swap":   two pieces are swapped (also impossible with normal moves)
export type CubeProblem = "pieces" | "twist" | "flip" | "swap";

export function findProblem(faces: Faces): { problem: CubeProblem; spots: Spot[] } | null {
  const { good, badSpots, corners, edges, cornerIds, edgeIds } = goodPieces(faces);
  if (good !== 20) return { problem: "pieces", spots: badSpots };
  const twist = corners.reduce((sum, c) => sum + c.twist, 0);
  if (twist % 3 !== 0) return { problem: "twist", spots: [] };
  const flip = edges.reduce((sum, e) => sum + e.flip, 0);
  if (flip % 2 !== 0) return { problem: "flip", spots: [] };
  if (isEven(cornerIds) !== isEven(edgeIds)) return { problem: "swap", spots: [] };
  return null;
}

// Could this cube really be solved?
export function isSolvable(faces: Faces): boolean {
  return findProblem(faces) === null;
}
