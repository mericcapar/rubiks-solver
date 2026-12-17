// Types for the parts of cubejs we use (the library has no types of its own).

type Table = ArrayLike<number>;

declare class Cube {
  // The solver's lookup tables (see src/logic/solverTables.ts).
  static moveTables: Record<string, Table[] | null>;
  static pruningTables: Record<string, Table | null>;
  // Builds the tables itself: very slow on a phone, so the app loads them instead.
  static initSolver(): void;
  static random(): Cube;
  // A cube from 54 face letters, in kociemba order ("UUUUUUUUURRR...").
  static fromString(facelets: string): Cube;
  asString(): string;
  move(moves: string): this;
  // The moves that solve the cube, e.g. "R U2 F' ...".
  solve(maxDepth?: number): string;
}

export = Cube;
