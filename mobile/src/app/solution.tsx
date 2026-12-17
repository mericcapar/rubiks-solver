import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Cube3D from "@/components/Cube3D";
import StepCube from "@/components/StepCube";
import { theme } from "@/constants/theme";
import { prepareSolver } from "@/lib/loadSolver";
import { VIEW_FOR_FACE } from "@/logic/cube3d";
import { applyMove } from "@/logic/cubeMoves";
import type { Faces } from "@/logic/pieces";
import { CENTER_NAMES } from "@/logic/scanSteps";
import { type Move, solveCube } from "@/logic/solver";
import { useCube } from "@/state/CubeContext";

type Mode = "step" | "list";

// What the solver gave us, and for which cube (so we know when it is out of date).
type Result =
  | { faces: Faces; moves: Move[]; states: Faces[] } // states[i] = the cube before step i
  | { faces: Faces; error: true };

// Words for screen readers only (nothing on screen says this).
function describe(move: Move): string {
  const turn = move.double ? "twice" : move.direction === "cw" ? "clockwise" : "counter-clockwise";
  return `${CENTER_NAMES[move.face]} face, ${turn}`;
}

const PAGE = 16; // space around the page
const GRID_GAP = 10; // space between thumbnails

export default function Solution() {
  const { scan } = useCube();
  const faces = scan?.finalFaces ?? null;
  const [result, setResult] = useState<Result | null>(null);
  const [mode, setMode] = useState<Mode>("step");
  const [step, setStep] = useState(0); // 0 = first move; moves.length = "Solved!"
  const [stage, setStage] = useState({ width: 0, height: 0 }); // room for the big cube
  const [listWidth, setListWidth] = useState(0);

  // Solve the cube. First wait for the solver tables, then wait a moment so
  // the "Preparing" spinner shows (solving can take a second on a phone).
  useEffect(() => {
    if (!faces) return;
    let cancelled = false; // true when the user left the screen (or changed the cube)
    let timer: ReturnType<typeof setTimeout> | undefined;

    function solve() {
      if (!faces || cancelled) return;
      try {
        const moves = solveCube(faces);
        const states = [faces];
        for (const move of moves) states.push(applyMove(states[states.length - 1], move.notation));
        setResult({ faces, moves, states });
      } catch {
        setResult({ faces, error: true });
      }
      setStep(0);
    }

    prepareSolver()
      .then(() => (timer = setTimeout(solve, 50)))
      .catch(() => !cancelled && setResult({ faces, error: true }));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [faces]);

  if (!faces) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center]}>
        <Text style={styles.big}>Nothing scanned yet</Text>
        <Pressable style={[styles.button, styles.wide]} onPress={() => router.replace("/scan")}>
          <Text style={styles.buttonText}>Scan your cube</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // Still working (or the result is for cube colors the user has changed since).
  if (!result || result.faces !== faces) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center]}>
        <ActivityIndicator size="large" color={theme.text} />
        <Text style={styles.muted}>Preparing…</Text>
      </SafeAreaView>
    );
  }

  if ("error" in result) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center]}>
        <Text style={styles.big}>Something went wrong</Text>
        <Pressable style={[styles.button, styles.wide]} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const { moves, states } = result;
  const total = moves.length;
  const done = step >= total; // past the last move: the cube is solved
  const move = done ? null : moves[step];

  // The big cube: as large as fits (leaving room for "Solved!" under it).
  const cubeSize = Math.min(stage.width, stage.height - (done ? 60 : 0), 440);
  const thumbSize = (listWidth - 2 * PAGE - 2 * GRID_GAP) / 3;

  function openStep(i: number) {
    setStep(i);
    setMode("step");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* The two modes, as two equal halves. Only shown when there are moves to show. */}
      {total > 0 && (
        <View style={styles.tabs} role="tablist">
          {(["step", "list"] as Mode[]).map((m) => (
            <Pressable
              key={m}
              role="tab"
              aria-selected={mode === m}
              onPress={() => setMode(m)}
              style={[styles.tab, mode === m && styles.tabSelected]}
            >
              <Text style={[styles.tabText, mode === m && styles.tabTextSelected]}>
                {m === "step" ? "Step by step" : "All steps"}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {mode === "step" || total === 0 ? (
        <>
          <View
            style={styles.stage}
            onLayout={(e) => setStage({ width: e.nativeEvent.layout.width - 2 * PAGE, height: e.nativeEvent.layout.height })}
          >
            {cubeSize > 0 && (
              <View
                style={{ width: cubeSize, height: cubeSize }}
                role="img"
                aria-label={move ? describe(move) : "Solved cube"}
              >
                <StepCube faces={states[step]} move={move} />
                {move?.double && (
                  <View style={[styles.badge, styles.bigBadge]}>
                    <Text style={[styles.badgeText, styles.bigBadgeText]}>x2</Text>
                  </View>
                )}
              </View>
            )}
            {done && <Text style={[styles.big, styles.solved]}>Solved!</Text>}
          </View>

          <View style={styles.footer}>
            {total > 0 ? (
              <>
                <Pressable
                  onPress={() => setStep(step - 1)}
                  disabled={step === 0}
                  style={({ pressed }) => [
                    styles.button,
                    styles.secondary,
                    step === 0 && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.buttonText, styles.secondaryText]}>Back</Text>
                </Pressable>
                <Text style={styles.counter} aria-live="polite">
                  {done ? "✓" : `Step ${step + 1} of ${total}`}
                </Text>
                <Pressable
                  onPress={() => (done ? router.dismissAll() : setStep(step + 1))}
                  style={({ pressed }) => [styles.button, pressed && styles.pressed]}
                >
                  <Text style={styles.buttonText}>{done ? "Done" : "Next"}</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => router.dismissAll()}
                style={({ pressed }) => [styles.button, styles.wide, pressed && styles.pressed]}
              >
                <Text style={styles.buttonText}>Done</Text>
              </Pressable>
            )}
          </View>
        </>
      ) : (
        // A grid of still cubes, 3 per row. FlatList only draws the rows near the screen.
        <FlatList
          data={moves}
          numColumns={3}
          keyExtractor={(_, i) => String(i)}
          extraData={step}
          onLayout={(e) => setListWidth(e.nativeEvent.layout.width)}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.gridRow}
          initialNumToRender={12}
          renderItem={({ item, index }) =>
            thumbSize > 0 ? (
              <Thumbnail
                move={item}
                faces={states[index]}
                number={index + 1}
                size={thumbSize}
                current={index === step}
                onPress={() => openStep(index)}
              />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

type ThumbnailProps = {
  move: Move;
  faces: Faces; // the cube before this step
  number: number;
  size: number;
  current: boolean; // the step the user is on
  onPress: () => void;
};

// One step in the grid: a small still cube with the arrow, the step number, and "x2".
function Thumbnail({ move, faces, number, size, current, onPress }: ThumbnailProps) {
  return (
    <Pressable
      onPress={onPress}
      aria-label={`Step ${number}: ${describe(move)}`}
      style={({ pressed }) => [
        styles.thumb,
        { width: size, height: size },
        current && styles.thumbCurrent,
        pressed && styles.pressed,
      ]}
    >
      <Cube3D faces={faces} view={VIEW_FOR_FACE[move.face]} arrow={move} />
      <View style={[styles.badge, styles.numberBadge]}>
        <Text style={styles.badgeText}>{number}</Text>
      </View>
      {move.double && (
        <View style={[styles.badge, styles.timesBadge]}>
          <Text style={styles.badgeText}>x2</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.background,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  big: {
    fontSize: 28,
    fontWeight: "bold",
    color: theme.text,
    textAlign: "center",
  },
  muted: {
    fontSize: 16,
    color: theme.textMuted,
  },
  tabs: {
    flexDirection: "row",
    margin: PAGE,
    marginBottom: 0,
    padding: 4,
    gap: 4,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  tab: {
    flex: 1, // both halves the same width
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabSelected: {
    backgroundColor: theme.text,
  },
  tabText: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.textMuted,
  },
  tabTextSelected: {
    color: "#FFFFFF",
  },
  stage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: PAGE,
  },
  badge: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: theme.text,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
  bigBadge: {
    top: 8,
    right: 8,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  bigBadgeText: {
    fontSize: 28,
  },
  numberBadge: {
    top: 4,
    left: 4,
    minWidth: 26,
    height: 26,
    paddingHorizontal: 5,
  },
  timesBadge: {
    top: 4,
    right: 4,
    height: 26,
    paddingHorizontal: 6,
  },
  solved: {
    marginTop: 12,
    color: theme.success,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: PAGE,
  },
  counter: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: "bold",
    color: theme.text,
    textAlign: "center",
  },
  button: {
    minWidth: 96,
    alignItems: "center",
    backgroundColor: theme.text,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  wide: {
    flex: 1,
  },
  secondary: {
    backgroundColor: theme.card,
    borderWidth: 2,
    borderColor: theme.text,
    paddingVertical: 14, // 2 less, for the border
  },
  secondaryText: {
    color: theme.text,
  },
  disabled: {
    opacity: 0.3,
  },
  pressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },
  grid: {
    padding: PAGE,
    gap: GRID_GAP,
  },
  gridRow: {
    gap: GRID_GAP,
  },
  thumb: {
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: theme.border,
    padding: 2,
  },
  thumbCurrent: {
    borderColor: theme.accent,
  },
});
