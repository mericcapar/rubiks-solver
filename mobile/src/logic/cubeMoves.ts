// Port of src/cube_moves.py: apply Rubik's Cube moves (U, R', F2, ...)
// to the 6 faces. Each face is 9 stickers, read left-to-right,
// top-to-bottom (the standard kociemba layout):
//
//     0 1 2
//     3 4 5
//     6 7 8

import { rotateFace } from "@/logic/orientation";
import type { FaceLetter } from "@/logic/scanSteps";

type Spot = [FaceLetter, number];

// When a face turns clockwise, 12 stickers on the neighbouring faces move too.
// They move in groups of 4: the sticker at the 1st spot moves to the 2nd,
// the 2nd to the 3rd, the 3rd to the 4th, and the 4th back to the 1st.
const SIDE_CYCLES: Record<FaceLetter, Spot[][]> = {
  U: [
    [["F", 0], ["L", 0], ["B", 0], ["R", 0]],
    [["F", 1], ["L", 1], ["B", 1], ["R", 1]],
    [["F", 2], ["L", 2], ["B", 2], ["R", 2]],
  ],
  D: [
    [["F", 6], ["R", 6], ["B", 6], ["L", 6]],
    [["F", 7], ["R", 7], ["B", 7], ["L", 7]],
    [["F", 8], ["R", 8], ["B", 8], ["L", 8]],
  ],
  F: [
    [["U", 6], ["R", 0], ["D", 2], ["L", 8]],
    [["U", 7], ["R", 3], ["D", 1], ["L", 5]],
    [["U", 8], ["R", 6], ["D", 0], ["L", 2]],
  ],
  B: [
    [["U", 2], ["L", 0], ["D", 6], ["R", 8]],
    [["U", 1], ["L", 3], ["D", 7], ["R", 5]],
    [["U", 0], ["L", 6], ["D", 8], ["R", 2]],
  ],
  R: [
    [["F", 2], ["U", 2], ["B", 6], ["D", 2]],
    [["F", 5], ["U", 5], ["B", 3], ["D", 5]],
    [["F", 8], ["U", 8], ["B", 0], ["D", 8]],
  ],
  L: [
    [["U", 0], ["F", 0], ["D", 0], ["B", 8]],
    [["U", 3], ["F", 3], ["D", 3], ["B", 5]],
    [["U", 6], ["F", 6], ["D", 6], ["B", 2]],
  ],
};

// How many clockwise quarter turns each move ending means.
// "R" = 1 turn, "R2" = 2 turns, "R'" = 3 turns (3 clockwise = 1 counter-clockwise).
const TURNS_FOR_SUFFIX: Record<string, number> = { "": 1, "2": 2, "'": 3, "2'": 2 };

// Turn one face a quarter turn clockwise. Returns new faces (the old ones are not changed).
function turnClockwise<T>(faces: Record<FaceLetter, T[]>, face: FaceLetter): Record<FaceLetter, T[]> {
  const result = {} as Record<FaceLetter, T[]>;
  for (const f of Object.keys(faces) as FaceLetter[]) result[f] = [...faces[f]];

  // 1) The stickers on the turned face itself rotate.
  result[face] = rotateFace(faces[face], 1);

  // 2) The stickers on the neighbouring faces move around in groups of 4.
  for (const cycle of SIDE_CYCLES[face]) {
    for (let i = 0; i < 4; i++) {
      const [fromFace, fromIndex] = cycle[i];
      const [toFace, toIndex] = cycle[(i + 1) % 4];
      result[toFace][toIndex] = faces[fromFace][fromIndex];
    }
  }
  return result;
}

// Apply one move like "R", "U'" or "F2".
export function applyMove<T>(faces: Record<FaceLetter, T[]>, move: string): Record<FaceLetter, T[]> {
  const face = move[0] as FaceLetter;
  const suffix = move.slice(1);
  if (!(face in SIDE_CYCLES) || !(suffix in TURNS_FOR_SUFFIX)) {
    throw new Error(`Unknown move: ${move}`);
  }
  let result = faces;
  for (let i = 0; i < TURNS_FOR_SUFFIX[suffix]; i++) result = turnClockwise(result, face);
  return result;
}

// Apply many moves: a string like "R U R' U'" or a list of moves.
export function applyMoves<T>(faces: Record<FaceLetter, T[]>, moves: string | string[]) {
  const list = typeof moves === "string" ? moves.split(" ").filter(Boolean) : moves;
  return list.reduce(applyMove, faces);
}

// True if every face has only one color.
export function isSolved<T>(faces: Record<FaceLetter, T[]>): boolean {
  return Object.values<T[]>(faces).every((stickers) => new Set(stickers).size === 1);
}
