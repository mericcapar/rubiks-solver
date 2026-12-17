import { useEffect, useRef, useState } from "react";

import Cube3D from "@/components/Cube3D";
import type { ColorName } from "@/logic/colors";
import { DEFAULT_VIEW, mixViews, type View, VIEW_FOR_FACE } from "@/logic/cube3d";
import type { FaceLetter } from "@/logic/scanSteps";
import type { Move } from "@/logic/solver";

type Props = {
  faces: Record<FaceLetter, ColorName[]>; // the cube before this step
  move: Move | null; // the step's move (null = no move: the cube is solved)
};

// Timing of the animations, in milliseconds.
const VIEW_TIME = 600; // turning the view toward a new side of the cube
const REST = 500; // the layer waits...
const TURN = 1300; // ...then slowly starts to turn...
const HOLD = 700; // ...stays there a moment, then starts again from 0
const HINT_DEGREES = 30; // how far the layer turns in the hint

const easeInOut = (t: number) => t * t * (3 - 2 * t);

// How far the layer is turned, `ms` after the hint started (it repeats).
function hintDegrees(ms: number): number {
  const t = ms % (REST + TURN + HOLD);
  if (t < REST) return 0;
  return HINT_DEGREES * easeInOut(Math.min(1, (t - REST) / TURN));
}

// The big cube of the "Step by step" mode: it turns its view to show the layer,
// and the layer slowly starts turning the right way, again and again.
export default function StepCube({ faces, move }: Props) {
  const target = move ? VIEW_FOR_FACE[move.face] : DEFAULT_VIEW;
  const [frame, setFrame] = useState<{ view: View; degrees: number }>({ view: target, degrees: 0 });
  const shownView = useRef<View>(target); // the view on screen right now

  useEffect(() => {
    const from = shownView.current;
    const moveView = from.yaw !== target.yaw || from.pitch !== target.pitch;
    const start = Date.now();
    // About 30 pictures a second: smooth enough, and light for the phone.
    const timer = setInterval(() => {
      const ms = Date.now() - start;
      let view = target;
      let degrees = 0;
      if (moveView && ms < VIEW_TIME) {
        view = mixViews(from, target, easeInOut(ms / VIEW_TIME));
      } else if (move) {
        // Clockwise is the negative direction around the face's axis (see cube3d.ts).
        const sign = move.direction === "cw" ? -1 : 1;
        degrees = sign * hintDegrees(moveView ? ms - VIEW_TIME : ms);
      }
      shownView.current = view;
      setFrame({ view, degrees });
    }, 33);
    return () => clearInterval(timer);
  }, [move, target]);

  return (
    <Cube3D
      faces={faces}
      view={frame.view}
      turn={move ? { face: move.face, degrees: frame.degrees } : undefined}
      arrow={move ?? undefined}
    />
  );
}
