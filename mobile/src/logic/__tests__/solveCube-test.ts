/// <reference types="node" />
import fs from "fs";
import path from "path";

import { applyMoves, isSolved } from "@/logic/cubeMoves";
import { parseMove, solveCube, solvedFaces } from "@/logic/solver";
import { setSolverTables } from "@/logic/solverTables";

beforeAll(() => {
  // In the app the tables come from an asset; here we read the same file from disk.
  const file = fs.readFileSync(path.join(__dirname, "../../../assets/solver-tables.bin"));
  setSolverTables(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
});

describe("parseMove", () => {
  it("reads the direction and double turns", () => {
    expect(parseMove("R")).toMatchObject({ face: "R", direction: "cw", double: false });
    expect(parseMove("U'")).toMatchObject({ face: "U", direction: "ccw", double: false });
    expect(parseMove("F2")).toMatchObject({ face: "F", double: true });
  });
});

describe("solveCube", () => {
  it("needs no moves for a solved cube", () => {
    expect(solveCube(solvedFaces())).toEqual([]);
  });

  // Scramble with our own cube moves, solve with cubejs, then apply the
  // solution with our own cube moves again: the cube must end up solved.
  // This also checks that both use the same face layout and turn directions.
  it.each([
    "R U F' D2 L B' U2 R'",
    "F",
    "L2 D' B R2 U F2 L' D B2 R' U2 F",
    "D L' U R2 B F' D2 L U' R B2 D' F L2 U",
  ])("solves %s", (scramble) => {
    const scrambled = applyMoves(solvedFaces(), scramble);
    const moves = solveCube(scrambled);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.length).toBeLessThanOrEqual(22);
    expect(isSolved(applyMoves(scrambled, moves.map((m) => m.notation)))).toBe(true);
  });
});
