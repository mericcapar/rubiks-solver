import { useEffect, useEffectEvent, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";
import { type Hint, hintText } from "@/logic/scanGuide";
import { theme } from "@/constants/theme";

const FACE = 96; // size of the drawn cube face
const START_MS = 150; // short rest before the first turn
const TURN_MS = 700; // one quarter turn
const PAUSE_MS = 250; // rest between two turns
const END_MS = 900; // rest on the new face, so the user can read the text
const FADE_MS = 200;

const UNKNOWN = "#C9CCD8"; // a sticker we don't know yet

type Stickers = (ColorName | null)[]; // 9 stickers, null = unknown (gray)
type Direction = "left" | "right" | "toward";

type Props = {
  from: Stickers; // the face just scanned
  hint: Hint; // which way to turn
  onDone: () => void; // called when the animation ends (or the user taps it)
};

// A face where we only know the center color (or nothing).
const centerOnly = (color: ColorName | null): Stickers => [null, null, null, null, color, null, null, null, null];

// The turns to draw for a hint, and the face that each one brings to the front.
function turnsFor(hint: Hint): { dir: Direction; to: Stickers }[] {
  switch (hint.kind) {
    case "left":
    case "right":
      return [{ dir: hint.kind, to: centerOnly(hint.target) }];
    case "tilt":
      return [{ dir: "toward", to: centerOnly(hint.target) }];
    case "tilt2":
      return [
        { dir: "toward", to: centerOnly(null) },
        { dir: "toward", to: centerOnly(hint.target) },
      ];
    default:
      return [];
  }
}

// Shows how to turn the cube to the next face. Plays once, then calls onDone.
export default function TurnAnimation({ from, hint, onDone }: Props) {
  const [turns] = useState(() => turnsFor(hint));
  // t goes from 0 to the number of turns: 0..1 is turn 1, 1..2 is turn 2.
  const [t] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  // The parent's onDone may change between renders; this must not restart the animation.
  const finish = useEffectEvent(() => onDone());

  useEffect(() => {
    const steps: Animated.CompositeAnimation[] = [Animated.delay(START_MS)];
    turns.forEach((_, i) => {
      if (i > 0) steps.push(Animated.delay(PAUSE_MS));
      steps.push(
        Animated.timing(t, {
          toValue: i + 1,
          duration: TURN_MS,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      );
    });
    steps.push(Animated.delay(END_MS));
    steps.push(Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }));

    const animation = Animated.sequence(steps);
    animation.start(({ finished }) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [t, fade, turns]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      <Pressable style={styles.backdrop} onPress={onDone} aria-label="Skip">
        <View style={styles.stage}>
          {turns.map((turn, i) => (
            <TurnLayer
              key={i}
              dir={turn.dir}
              from={i === 0 ? from : turns[i - 1].to}
              to={turn.to}
              index={i}
              t={t}
            />
          ))}
        </View>
        <View style={styles.pill}>
          <Text style={styles.text}>{hintText(hint)}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

type LayerProps = { dir: Direction; from: Stickers; to: Stickers; index: number; t: Animated.Value };

// One quarter turn: the old face turns away, the new face turns in.
// Each face turns around the middle of the cube, which is half a face
// behind it. We fake that with a slide (sine of the angle) plus a rotation.
function TurnLayer({ dir, from, to, index, t }: LayerProps) {
  // Only show this layer while its own turn is playing (or waiting to play).
  const opacity = t.interpolate({
    inputRange: [index - 0.01, index, index + 1, index + 1.01],
    outputRange: [0, 1, 1, 0],
    extrapolate: "clamp",
  });

  // Progress of this turn: 0 to 1, sampled so the slide follows a sine curve.
  const samples = [0, 0.25, 0.5, 0.75, 1];
  const input = samples.map((p) => index + p);
  const half = FACE / 2;
  const sin = (p: number) => Math.sin((p * Math.PI) / 2); // 0 -> 1
  const cos = (p: number) => Math.cos((p * Math.PI) / 2); // 1 -> 0
  const line = (values: (p: number) => number) =>
    t.interpolate({ inputRange: input, outputRange: samples.map(values), extrapolate: "clamp" });
  const angle = (values: (p: number) => number) =>
    t.interpolate({ inputRange: input, outputRange: samples.map((p) => `${values(p)}deg`), extrapolate: "clamp" });

  let outStyle;
  let inStyle;
  if (dir === "toward") {
    // The old face goes down, the top face comes to the front.
    outStyle = [{ perspective: 700 }, { translateY: line((p) => half * sin(p)) }, { rotateX: angle((p) => -90 * p) }];
    inStyle = [{ perspective: 700 }, { translateY: line((p) => -half * cos(p)) }, { rotateX: angle((p) => 90 * (1 - p)) }];
  } else {
    // "Turn the cube left": the cube's LEFT side comes to the front, so the
    // old face slides away to the right and the new face comes in from the left.
    // "Turn the cube right" is the opposite. (d = which way the old face slides.)
    const d = dir === "left" ? 1 : -1;
    outStyle = [{ perspective: 700 }, { translateX: line((p) => d * half * sin(p)) }, { rotateY: angle((p) => d * 90 * p) }];
    inStyle = [{ perspective: 700 }, { translateX: line((p) => -d * half * cos(p)) }, { rotateY: angle((p) => -d * 90 * (1 - p)) }];
  }

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity }]}>
      <Animated.View style={[styles.faceBox, { transform: outStyle }]}>
        <Face stickers={from} />
      </Animated.View>
      <Animated.View style={[styles.faceBox, { transform: inStyle }]}>
        <Face stickers={to} />
      </Animated.View>
    </Animated.View>
  );
}

function Face({ stickers }: { stickers: Stickers }) {
  const gap = 4;
  const size = (FACE - 4 * gap) / 3;
  return (
    <View style={[styles.face, { padding: gap, gap }]}>
      {[0, 1, 2].map((r) => (
        <View key={r} style={{ flexDirection: "row", gap }}>
          {[0, 1, 2].map((c) => {
            const color = stickers[r * 3 + c];
            return (
              <View
                key={c}
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 6,
                  backgroundColor: color ? CUBE_COLORS[COLOR_LETTER[color]] : UNKNOWN,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(10, 10, 30, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  stage: {
    width: FACE * 2,
    height: FACE * 2,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  faceBox: {
    position: "absolute",
    backfaceVisibility: "hidden",
  },
  face: {
    width: FACE,
    height: FACE,
    backgroundColor: theme.text,
    borderRadius: 12,
  },
  pill: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  text: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.text,
    textAlign: "center",
  },
});
