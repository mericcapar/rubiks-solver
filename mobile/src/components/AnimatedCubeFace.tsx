import { type ReactNode, useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import {
  applyMove,
  applyMoves,
  type Color,
  type Cube,
  frontFace,
  type Move,
  randomMoves,
  solvedCube,
  turnWholeCube,
  undoMoves,
} from "@/lib/cube";

// Timing, in milliseconds. Change these to make the animation faster or slower.
const SLIDE_MS = 650; // one row/column slide
const PAUSE_MS = 350; // rest between two moves
const HOLD_MS = 2000; // how long the solved face stays
const FADE_MS = 350; // fade out/in when we scramble again

// The first scramble is always the same. (A random one would differ between
// the server and the browser on the web version and cause a warning.)
const FIRST_SCRAMBLE: Move[] = [
  { kind: "row", index: 0, dir: -1 },
  { kind: "col", index: 2, dir: 1 },
  { kind: "row", index: 2, dir: 1 },
  { kind: "col", index: 0, dir: -1 },
  { kind: "row", index: 1, dir: -1 },
  { kind: "col", index: 1, dir: 1 },
  { kind: "row", index: 0, dir: 1 },
];

// A new round: a scrambled cube, plus the moves that solve it.
function newRound(scramble: Move[], wholeTurns: number) {
  const solved = turnWholeCube(solvedCube(), wholeTurns); // a different color in front
  return { cube: applyMoves(solved, scramble), solution: undoMoves(scramble) };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const run = (anim: Animated.CompositeAnimation) =>
  new Promise((resolve) => anim.start(resolve));

type Props = {
  size?: number; // size of one sticker
  gap?: number; // space between stickers
};

// A cube face that keeps solving itself: rows and columns slide like a real
// cube until the face is one color, then it waits, scrambles, and repeats.
export default function AnimatedCubeFace({ size = 52, gap = 6 }: Props) {
  const [cube, setCube] = useState<Cube>(() => newRound(FIRST_SCRAMBLE, 0).cube);
  const [move, setMove] = useState<Move | null>(null); // the move being animated now
  // Animated values, created once. progress: 0 = move starts, 1 = move done.
  const [progress] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let stopped = false; // set to true when the screen closes

    async function loop() {
      let round = newRound(FIRST_SCRAMBLE, 0);
      let wholeTurns = 0;

      while (!stopped) {
        // 1) Solve: play the moves one by one.
        let current = round.cube;
        for (const m of round.solution) {
          progress.setValue(0);
          setMove(m);
          await nextFrame(); // let the sliding strip appear first
          await run(
            Animated.timing(progress, {
              toValue: 1,
              duration: SLIDE_MS,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          );
          if (stopped) return;
          current = applyMove(current, m);
          setCube(current);
          setMove(null);
          await sleep(PAUSE_MS);
        }

        // 2) Hold the solved face.
        await sleep(HOLD_MS);
        if (stopped) return;

        // 3) Fade out, scramble (6 to 8 moves), fade back in.
        await run(Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }));
        wholeTurns = (wholeTurns + 1) % 4;
        round = newRound(randomMoves(6 + Math.floor(Math.random() * 3)), wholeTurns);
        setCube(round.cube);
        await run(Animated.timing(opacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }));
        await sleep(PAUSE_MS);
      }
    }

    loop();
    return () => {
      stopped = true;
      progress.stopAnimation();
      opacity.stopAnimation();
    };
  }, [progress, opacity]);

  const face = frontFace(cube);
  const step = size + gap; // distance from one sticker to the next
  const lineLength = 3 * size + 2 * gap;
  const faceSize = 3 * size + 4 * gap;

  // Is this square inside the row/column that is moving right now?
  const isMoving = (row: number, col: number) =>
    move !== null && (move.kind === "row" ? row === move.index : col === move.index);

  const sticker = (color: Color, key: string) => (
    <View
      key={key}
      style={{ width: size, height: size, borderRadius: size / 6, backgroundColor: CUBE_COLORS[color] }}
    />
  );

  return (
    <Animated.View
      style={[styles.face, { width: faceSize, height: faceSize, opacity }]}
      role="img"
      aria-label="A cube face being solved, move by move"
    >
      {/* The 9 squares that are not moving. */}
      {face.map((color, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        if (isMoving(row, col)) return null;
        return (
          <View key={i} style={{ position: "absolute", left: gap + col * step, top: gap + row * step }}>
            {sticker(color, "s")}
          </View>
        );
      })}

      {/* The moving row/column: a strip of 6 squares (3 now + 3 coming in)
          that slides inside a window the size of one row/column. */}
      {move && (
        <SlidingLine
          move={move}
          cube={cube}
          progress={progress}
          gap={gap}
          step={step}
          lineLength={lineLength}
          size={size}
          sticker={sticker}
        />
      )}
    </Animated.View>
  );
}

type LineProps = {
  move: Move;
  cube: Cube;
  progress: Animated.Value;
  gap: number;
  step: number;
  lineLength: number;
  size: number;
  sticker: (color: Color, key: string) => ReactNode;
};

function SlidingLine({ move, cube, progress, gap, step, lineLength, size, sticker }: LineProps) {
  const isRow = move.kind === "row";
  const cells = (face: Color[]) =>
    [0, 1, 2].map((k) => (isRow ? face[move.index * 3 + k] : face[k * 3 + move.index]));

  const now = cells(frontFace(cube));
  const coming = cells(frontFace(applyMove(cube, move)));

  // Sliding left/up: the new squares wait after the current ones and the strip moves back.
  // Sliding right/down: the new squares wait before, and the strip moves forward.
  const strip = move.dir === -1 ? [...now, ...coming] : [...coming, ...now];
  const distance = 3 * step;
  const offset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: move.dir === -1 ? [0, -distance] : [-distance, 0],
  });

  return (
    <View
      style={{
        position: "absolute",
        overflow: "hidden",
        left: isRow ? gap : gap + move.index * step,
        top: isRow ? gap + move.index * step : gap,
        width: isRow ? lineLength : size,
        height: isRow ? size : lineLength,
      }}
    >
      <Animated.View
        style={{
          flexDirection: isRow ? "row" : "column",
          gap,
          transform: [isRow ? { translateX: offset } : { translateY: offset }],
        }}
      >
        {strip.map((color, k) => sticker(color, String(k)))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    backgroundColor: "#1B1B3A",
    borderRadius: 16,
    // Soft shadow so the cube "floats" a little on the light background.
    shadowColor: "#1B1B3A",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
