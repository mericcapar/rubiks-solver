// A tiny model of a real 3x3 cube, used by the Home screen animation.
//
// Every sticker has a position (x, y, z) and a "normal" (which way it faces).
//   x: -1 left  ... 1 right
//   y: -1 bottom ... 1 top
//   z: -1 back  ... 1 front (the face we show on screen)
// A move turns one layer of the cube by 90 degrees, like a real cube.

export type Color = "W" | "Y" | "R" | "O" | "B" | "G";
type Vec = [number, number, number];
export type Sticker = { pos: Vec; normal: Vec; color: Color };
export type Cube = Sticker[];

// The front face only has two kinds of moves:
// - "row": a row slides left (dir -1) or right (dir 1)
// - "col": a column slides up (dir -1) or down (dir 1)
export type Move = { kind: "row" | "col"; index: number; dir: -1 | 1 };

// A solved cube: white on top, green in front, red on the right, and so on.
export function solvedCube(): Cube {
  const cube: Cube = [];
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        if (x !== 0) cube.push({ pos: [x, y, z], normal: [x, 0, 0], color: x > 0 ? "R" : "O" });
        if (y !== 0) cube.push({ pos: [x, y, z], normal: [0, y, 0], color: y > 0 ? "W" : "Y" });
        if (z !== 0) cube.push({ pos: [x, y, z], normal: [0, 0, z], color: z > 0 ? "G" : "B" });
      }
    }
  }
  return cube;
}

// Turn one point by 90 degrees, in the direction of the move.
function rotate([x, y, z]: Vec, move: Move): Vec {
  if (move.kind === "row") {
    // Turn around the up-down axis. Sliding left: front goes to the left side.
    return move.dir === -1 ? [-z, y, x] : [z, y, -x];
  }
  // Turn around the left-right axis. Sliding up: front goes to the top.
  return move.dir === -1 ? [x, z, -y] : [x, -z, y];
}

// Is this sticker in the row or column that the move turns?
function inLayer(sticker: Sticker, move: Move): boolean {
  if (move.kind === "row") return sticker.pos[1] === 1 - move.index; // row 0 is the top (y = 1)
  return sticker.pos[0] === move.index - 1; // column 0 is the left (x = -1)
}

export function applyMove(cube: Cube, move: Move): Cube {
  return cube.map((s) =>
    inLayer(s, move) ? { ...s, pos: rotate(s.pos, move), normal: rotate(s.normal, move) } : s,
  );
}

export function applyMoves(cube: Cube, moves: Move[]): Cube {
  return moves.reduce(applyMove, cube);
}

// Turn the WHOLE cube left, so a different color ends up in front.
export function turnWholeCube(cube: Cube, times: number): Cube {
  let result = cube;
  for (let i = 0; i < times; i++) {
    result = result.map((s) => ({
      ...s,
      pos: rotate(s.pos, { kind: "row", index: 0, dir: -1 }),
      normal: rotate(s.normal, { kind: "row", index: 0, dir: -1 }),
    }));
  }
  return result;
}

// The 9 colors of the front face, row by row (top-left to bottom-right).
export function frontFace(cube: Cube): Color[] {
  const face: Color[] = new Array(9);
  for (const s of cube) {
    if (s.normal[2] === 1) {
      const row = 1 - s.pos[1];
      const col = s.pos[0] + 1;
      face[row * 3 + col] = s.color;
    }
  }
  return face;
}

// Random moves. We never turn the same row/column twice in a row,
// so no move undoes the one before it.
export function randomMoves(count: number): Move[] {
  const moves: Move[] = [];
  while (moves.length < count) {
    const move: Move = {
      kind: Math.random() < 0.5 ? "row" : "col",
      index: Math.floor(Math.random() * 3),
      dir: Math.random() < 0.5 ? -1 : 1,
    };
    const last = moves[moves.length - 1];
    if (last && last.kind === move.kind && last.index === move.index) continue;
    moves.push(move);
  }
  return moves;
}

// The moves that undo a scramble: same moves, backwards, in the other direction.
export function undoMoves(moves: Move[]): Move[] {
  return [...moves].reverse().map((m) => ({ ...m, dir: m.dir === 1 ? -1 : 1 }));
}
