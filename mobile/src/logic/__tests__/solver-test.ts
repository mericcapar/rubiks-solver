import { applyMoves } from "@/logic/cubeMoves";
import { findOrientation, rotateFace } from "@/logic/orientation";
import type { Faces } from "@/logic/pieces";
import { buildKociembaString, checkColorCounts, checkCube, solvedFaces } from "@/logic/solver";

// A copy of the faces, so a test can change stickers safely.
const copy = (faces: Faces): Faces =>
  Object.fromEntries(Object.entries(faces).map(([f, s]) => [f, [...s]])) as Faces;

describe("checkColorCounts", () => {
  it("passes a solved cube", () => {
    expect(checkColorCounts(solvedFaces())).toBeNull();
  });

  it("explains which colors are wrong", () => {
    const faces = solvedFaces();
    faces.R[0] = "orange"; // one red sticker read as orange
    expect(checkColorCounts(faces)).toBe(
      "Red appears 8 times, orange 10 times. Each color must appear 9 times.",
    );
  });
});

describe("checkCube", () => {
  it("passes a solved cube", () => {
    expect(checkCube(solvedFaces())).toBeNull();
  });

  it("passes a scrambled cube", () => {
    expect(checkCube(applyMoves(solvedFaces(), "R U F' D2 L B' U2 R'"))).toBeNull();
  });

  it("finds a twisted corner", () => {
    const faces = copy(solvedFaces());
    // Corner U-R-F: white/red/green becomes green/white/red.
    [faces.U[8], faces.R[0], faces.F[2]] = ["green", "white", "red"];
    expect(checkCube(faces)?.message).toMatch(/corner looks twisted/);
  });

  it("finds a flipped edge", () => {
    const faces = copy(applyMoves(solvedFaces(), "R U"));
    [faces.U[7], faces.F[1]] = [faces.F[1], faces.U[7]];
    expect(checkCube(faces)?.message).toMatch(/edge looks flipped/);
  });

  it("finds two swapped edges", () => {
    const faces = copy(solvedFaces());
    // Swap the U-R and U-F edges.
    [faces.R[1], faces.F[1]] = ["green", "red"];
    expect(checkCube(faces)?.message).toMatch(/swapped/);
  });

  it("marks the stickers of a piece that can't exist", () => {
    const faces = copy(solvedFaces());
    // Swap two stickers so counts stay right, but the pieces become impossible.
    // The U-R edge becomes white/white, which no real edge has.
    [faces.U[7], faces.R[1]] = ["red", "white"];
    const result = checkCube(faces);
    expect(result?.message).toMatch(/don't fit together/);
    expect(result?.spots).toEqual(
      expect.arrayContaining([
        ["U", 5],
        ["R", 1],
      ]),
    );
  });
});

describe("buildKociembaString", () => {
  it("builds the solved string", () => {
    expect(buildKociembaString(solvedFaces())).toBe(
      "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB",
    );
  });
});

describe("findOrientation", () => {
  it("finds how each face of a scrambled cube was turned", () => {
    const cube = applyMoves(solvedFaces(), "R U F' D2 L B' U2 R'");
    const scanned = copy(cube);
    scanned.F = rotateFace(cube.F, 1);
    scanned.U = rotateFace(cube.U, 2);
    const result = findOrientation(scanned);
    expect(result.status).toBe("ok");
    expect(rotateFace(scanned.F, result.rotations.F)).toEqual(cube.F);
    expect(rotateFace(scanned.U, result.rotations.U)).toEqual(cube.U);
  });
});
