// Port of src/solver.py: the checks we run before solving, the
// 54-letter string the solver needs, and the solving itself (with cubejs).

import Cube from "@/vendor/cubejs";

import type { ColorName } from "@/logic/colors";
import { type CubeProblem, type Faces, findProblem, type Spot } from "@/logic/pieces";
import { CENTER_NAMES, FACE_OF_COLOR, FACE_ORDER, type FaceLetter } from "@/logic/scanSteps";

// The 6 colors, in the order we list them in messages.
const COLORS: ColorName[] = FACE_ORDER.map((face) => CENTER_NAMES[face]);

// A solved cube: every sticker has its center's color.
export function solvedFaces(): Faces {
  return Object.fromEntries(
    FACE_ORDER.map((face) => [face, new Array(9).fill(CENTER_NAMES[face])]),
  ) as Faces;
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

// Return an error message if any color does not appear exactly 9 times, else null.
// Like check_color_counts() in Python, with a friendlier message.
export function checkColorCounts(faces: Faces): string | null {
  const counts = Object.fromEntries(COLORS.map((c) => [c, 0])) as Record<ColorName, number>;
  for (const face of FACE_ORDER) for (const color of faces[face]) counts[color]++;

  const wrong = COLORS.filter((c) => counts[c] !== 9);
  if (wrong.length === 0) return null;
  // e.g. "Red appears 10 times, orange 8 times."
  const times = (n: number) => (n === 1 ? "1 time" : `${n} times`);
  const parts = wrong.map((c, i) =>
    i === 0 ? `${capitalize(c)} appears ${times(counts[c])}` : `${c} ${times(counts[c])}`,
  );
  return `${parts.join(", ")}. Each color must appear 9 times.`;
}

const PROBLEM_MESSAGES: Record<CubeProblem, string> = {
  pieces:
    "Some stickers don't fit together: a real cube has no piece with these colors, " +
    "or the same piece shows up twice. Fix the marked stickers, or turn a face that was scanned the wrong way.",
  twist:
    "One corner looks twisted. Check the corner stickers, or turn a face that was scanned the wrong way.",
  flip: "One edge looks flipped. Check the edge stickers, or turn a face that was scanned the wrong way.",
  swap:
    "Two pieces look swapped, which a real cube can't do. Check the stickers, " +
    "or turn a face that was scanned the wrong way.",
};

// Every corner and edge exists exactly once, no twisted corner, no flipped
// edge, no single swap. The solver must never get an impossible cube
// (it can run forever), so we check this first.
// Returns null when OK, else a message and the stickers to mark.
export function checkSolvable(faces: Faces): { message: string; spots: Spot[] } | null {
  const found = findProblem(faces);
  if (!found) return null;
  return { message: PROBLEM_MESSAGES[found.problem], spots: found.spots };
}

// All the checks, in order. Returns null when the cube is ready to solve.
export function checkCube(faces: Faces): { message: string; spots: Spot[] } | null {
  const countError = checkColorCounts(faces);
  if (countError) return { message: countError, spots: [] };
  return checkSolvable(faces);
}

// The 54 face letters kociemba expects, e.g. "UUUUUUUUURRR...".
export function buildKociembaString(faces: Faces): string {
  return FACE_ORDER.map((face) => faces[face].map((color) => FACE_OF_COLOR[color]).join("")).join("");
}

// One solving step: which face to turn, and how.
export type Move = {
  face: FaceLetter;
  // Looking straight at that face: "cw" = clockwise, "ccw" = counter-clockwise.
  direction: "cw" | "ccw";
  double: boolean; // true = turn it twice (then the direction does not matter)
  notation: string; // the move in cube notation, e.g. "R'" (used for the cube moves, not shown)
};

// "R" -> clockwise, "R'" -> counter-clockwise, "R2" -> twice.
export function parseMove(notation: string): Move {
  const face = notation[0] as FaceLetter;
  const suffix = notation.slice(1);
  return {
    face,
    direction: suffix === "'" ? "ccw" : "cw",
    double: suffix === "2",
    notation,
  };
}

const SOLVED_STRING = FACE_ORDER.map((face) => face.repeat(9)).join("");

// The moves that solve the cube. The cube must pass checkCube() first, and
// the solver tables must be loaded (see src/lib/loadSolver.ts).
// An already solved cube needs no moves (like the shortcut in solver.py).
export function solveCube(faces: Faces): Move[] {
  const facelets = buildKociembaString(faces);
  if (facelets === SOLVED_STRING) return [];
  const solution = Cube.fromString(facelets).solve();
  return solution.split(" ").filter(Boolean).map(parseMove);
}
