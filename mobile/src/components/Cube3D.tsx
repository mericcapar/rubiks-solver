import Svg, { Path, Polygon as SvgPolygon } from "react-native-svg";

import { CUBE_COLORS } from "@/components/CubeFace";
import { theme } from "@/constants/theme";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";
import { arrowCurve, arrowHead, buildScene, type Point, type Turn, type View } from "@/logic/cube3d";
import type { FaceLetter } from "@/logic/scanSteps";
import type { Move } from "@/logic/solver";

type Props = {
  faces: Record<FaceLetter, ColorName[]>;
  view: View; // where we look at the cube from
  turn?: Turn; // a layer turned part of the way (for the animation)
  arrow?: Move; // draw the turn arrow for this move
};

const BODY = "#1B1B3A"; // the dark plastic of the cube

// Make a color darker for sides that get less light (k from 0 to 1).
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number) => Math.round(((n >> shift) & 255) * k);
  return `rgb(${part(16)},${part(8)},${part(0)})`;
}

const toText = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ");

// The cube in 3D. It fills its parent (give the parent a width and height).
export default function Cube3D({ faces, view, turn, arrow }: Props) {
  const polygons = buildScene(faces, view, turn);
  const curve = arrow && arrowCurve(arrow.face, arrow.direction, view);
  const line = curve && "M " + curve.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(" L ");
  const head = curve && toText(arrowHead(curve));

  return (
    // The drawing reaches at most 2.54 units from the center (cube + arrow, also while
    // turning), plus the arrow outline: so we show from -2.8 to 2.8.
    <Svg width="100%" height="100%" viewBox="-2.8 -2.8 5.6 5.6">
      {polygons.map((p, i) => {
        const base = p.color ? CUBE_COLORS[COLOR_LETTER[p.color]] : BODY;
        const fill = shade(base, 0.72 + 0.28 * p.light);
        return (
          <SvgPolygon
            key={i}
            points={toText(p.points)}
            fill={fill}
            // A thin border in the same color makes the sticker corners round.
            stroke={p.color ? fill : BODY}
            strokeWidth={p.color ? 0.1 : 0.04}
            strokeLinejoin="round"
          />
        );
      })}
      {line && head && (
        <>
          {/* A white outline first, so the dark arrow shows over any color. */}
          <Path d={line} stroke="#FFFFFF" strokeWidth={0.42} strokeLinecap="round" fill="none" />
          <SvgPolygon points={head} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={0.2} strokeLinejoin="round" />
          <Path d={line} stroke={theme.text} strokeWidth={0.22} strokeLinecap="round" fill="none" />
          <SvgPolygon points={head} fill={theme.text} />
        </>
      )}
    </Svg>
  );
}
