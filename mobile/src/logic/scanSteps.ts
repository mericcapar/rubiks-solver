// Which color belongs to which face. The faces can be scanned in any order
// and held any way up: orientation.ts works out how each face was turned.

import type { ColorName } from "@/logic/colors";

// Face letters, as kociemba names them: Up, Right, Front, Down, Left, Back.
export type FaceLetter = "U" | "R" | "F" | "D" | "L" | "B";

// The kociemba order of the faces.
export const FACE_ORDER: FaceLetter[] = ["U", "R", "F", "D", "L", "B"];

// The color of each center, by face (white on top, green in front).
export const CENTER_NAMES: Record<FaceLetter, ColorName> = {
  U: "white",
  R: "red",
  F: "green",
  D: "yellow",
  L: "orange",
  B: "blue",
};

// The other way around: which face has this center color.
export const FACE_OF_COLOR = Object.fromEntries(
  FACE_ORDER.map((face) => [CENTER_NAMES[face], face]),
) as Record<ColorName, FaceLetter>;
