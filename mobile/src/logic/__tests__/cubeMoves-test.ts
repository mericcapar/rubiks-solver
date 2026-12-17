import { applyMove, applyMoves, isSolved } from "@/logic/cubeMoves";
import { buildKociembaString, solvedFaces } from "@/logic/solver";

describe("cubeMoves", () => {
  it("a solved cube is solved", () => {
    expect(isSolved(solvedFaces())).toBe(true);
  });

  it("one move scrambles the cube", () => {
    expect(isSolved(applyMove(solvedFaces(), "R"))).toBe(false);
  });

  it("turning a face 4 times brings it back", () => {
    for (const face of ["U", "R", "F", "D", "L", "B"]) {
      expect(isSolved(applyMoves(solvedFaces(), [face, face, face, face]))).toBe(true);
    }
  });

  it("R U R' U' six times brings the cube back", () => {
    const moves = Array(6).fill("R U R' U'").join(" ");
    expect(isSolved(applyMoves(solvedFaces(), moves))).toBe(true);
  });

  it("a scramble and its undo give a solved cube", () => {
    const scrambled = applyMoves(solvedFaces(), "R U F' D2 L B'");
    expect(isSolved(applyMoves(scrambled, "B L' D2 F U' R'"))).toBe(true);
  });

  it("gives the same result as the Python code (src/cube_moves.py)", () => {
    const faces = applyMoves(solvedFaces(), "R U F' D2 L B' U2 R'");
    expect(buildKociembaString(faces)).toBe(
      "RRLUULDRUFUULRLUDLLBLUFBUBRRDBRDFFRBBBFLLFDFFBDDDBFDUR",
    );
  });

  it("does not change the faces it was given", () => {
    const faces = solvedFaces();
    applyMove(faces, "F");
    expect(isSolved(faces)).toBe(true);
  });

  it("rejects unknown moves", () => {
    expect(() => applyMove(solvedFaces(), "X")).toThrow("Unknown move");
  });
});
