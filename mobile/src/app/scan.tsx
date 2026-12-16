import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CUBE_COLORS } from "@/components/CubeFace";
import CubeMap from "@/components/CubeMap";
import ProgressDots from "@/components/ProgressDots";
import TurnAnimation from "@/components/TurnAnimation";
import { theme } from "@/constants/theme";
import {
  averageSample,
  detectFace,
  isSolidFace,
  looksLikeFace,
  type Sample,
  type Steady,
  steadyProgress,
  trackSteady,
} from "@/logic/autoCapture";
import { classifyByCenters, classifyColor, COLOR_LETTER, type ColorName, type RGB } from "@/logic/colors";
import { findOrientation, rotateFace } from "@/logic/orientation";
import { type Hint, hintText, nextHint } from "@/logic/scanGuide";
import { CENTER_NAMES, FACE_OF_COLOR, FACE_ORDER, type FaceLetter } from "@/logic/scanSteps";
import { readFaceColors } from "@/lib/photo";
import { useCube } from "@/state/CubeContext";

const LOOP_GAP_MS = 300; // at least this long between two looks through the camera
const FLASH_MS = 450; // the grid turns green this long after a capture
const FINISH_MS = 900; // "All 6 faces scanned!" stays this long, then Review opens

const YELLOW = "#FFD500";
const GREEN = "#00C46A";

// One scanned face: the 9 measured colors and the color guess for each.
type Scanned = { rgb: RGB[]; guesses: ColorName[] };
type ScannedFaces = Partial<Record<ColorName, Scanned>>; // by center color

const NAME = (c: ColorName) => c[0].toUpperCase() + c.slice(1);

// Phase 3: scan the 6 faces with the camera.
export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();

  // Still asking the phone if we may use the camera.
  if (!permission) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  if (!permission.granted) {
    return <PermissionMessage canAskAgain={permission.canAskAgain} onAllow={requestPermission} />;
  }

  return <Scanner />;
}

function Scanner() {
  const insets = useSafeAreaInsets();
  const { setScan } = useCube();
  const camera = useRef<CameraView>(null);

  // What the screen shows.
  const [cameraReady, setCameraReady] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 }); // size of the camera area
  const [faces, setFaces] = useState<ScannedFaces>({});
  const [live, setLive] = useState<ColorName[] | null>(null); // colors seen right now
  const [progress, setProgress] = useState(0); // 0..1: how long the cube has been steady
  const [status, setStatus] = useState("Show any face of the cube");
  const [flash, setFlash] = useState(false);
  const [turn, setTurn] = useState<{ from: ColorName[]; hint: Hint } | null>(null);
  const [finished, setFinished] = useState(false);

  // What the camera loop remembers between two looks (no need to redraw for these).
  const scannedRef = useRef<ScannedFaces>({});
  const orderRef = useRef<ColorName[]>([]); // scan order, for the turn hints
  const steadyRef = useRef<Steady>(null);
  const manualRef = useRef(false); // the shutter button was tapped
  const lastRef = useRef<ColorName | null>(null); // the face captured last
  const usePictureRef = useRef(Platform.OS !== "web"); // keep photos in memory (faster)

  const guide = Math.round(Math.min(area.width * 0.6, area.height * 0.5));
  const paused = turn !== null || finished;

  function onLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setArea({ width, height });
  }

  // The camera loop: look through the camera about twice a second,
  // and capture by itself when a new face stays steady.
  useEffect(() => {
    if (!cameraReady || paused || guide <= 0) return;
    let stopped = false;

    async function takeSample(): Promise<Sample | null> {
      const cam = camera.current;
      if (!cam) return null;
      try {
        if (usePictureRef.current) {
          try {
            const picture = await cam.takePictureAsync({ pictureRef: true, shutterSound: false });
            try {
              return await readFaceColors(picture, area, guide);
            } finally {
              picture.release();
            }
          } catch {
            usePictureRef.current = false; // this phone can't: save small files instead
          }
        }
        const photo = await cam.takePictureAsync({ quality: 0.7, shutterSound: false });
        return await readFaceColors(photo.uri, area, guide);
      } catch {
        return null;
      }
    }

    function defaultStatus() {
      return Object.keys(scannedRef.current).length === 0
        ? "Show any face of the cube"
        : "Show a face you haven't scanned";
    }

    function resetSteady() {
      steadyRef.current = null;
      setProgress(0);
    }

    function capture(sample: Sample, color: ColorName) {
      const entry = { rgb: sample.rgb, guesses: sample.rgb.map(classifyColor) };
      const next = { ...scannedRef.current, [color]: entry };
      scannedRef.current = next;
      orderRef.current = [...orderRef.current.filter((c) => c !== color), color];
      lastRef.current = color;
      setFaces(next);
      resetSteady();
      setLive(null);
      setFlash(true);
      setTimeout(() => setFlash(false), FLASH_MS);

      if (Object.keys(next).length === 6) {
        setStatus("All 6 faces scanned!");
        setFinished(true);
        return;
      }
      const hint = nextHint(orderRef.current);
      if (hint && hint.kind !== "any") {
        setStatus(hintText(hint));
        setTurn({ from: entry.guesses, hint });
      } else {
        setStatus("Show a face you haven't scanned");
      }
    }

    function handle(sample: Sample) {
      const manual = manualRef.current;
      manualRef.current = false;
      const centers = Object.fromEntries(
        Object.entries(scannedRef.current).map(([color, face]) => [color, face.rgb[4]]),
      );
      const { color, already } = detectFace(sample.rgb[4], centers);
      const isFace = looksLikeFace(sample);
      setLive(isFace || manual ? sample.rgb.map(classifyColor) : null);

      if (already) {
        resetSteady();
        if (!isFace && !manual) setStatus(defaultStatus());
        else if (color === lastRef.current) setStatus(`${NAME(color)} saved. Turn to a new face.`);
        else setStatus(`${NAME(color)} is already scanned`);
        return;
      }
      if (manual) return capture(sample, color); // the shutter button: take it as it is
      if (!isFace) {
        resetSteady();
        setStatus(defaultStatus());
        return;
      }
      if (isSolidFace(sample)) {
        // A one-color face looks like a wall, so we don't take it by ourselves.
        // Gray or white is most likely a wall or a table: say nothing special.
        resetSteady();
        setLive(null);
        const wallLike = classifyColor(sample.rgb[4]) === "white";
        setStatus(wallLike ? defaultStatus() : "One-color face? Tap the round button.");
        return;
      }
      const now = Date.now();
      const steady = trackSteady(steadyRef.current, sample, now);
      steadyRef.current = steady;
      const p = steadyProgress(steady, now);
      setProgress(Math.max(p, 0.05)); // show the yellow grid and bar right away
      setStatus("Hold still…");
      if (p >= 1 && steady) capture(averageSample(steady.samples), color);
    }

    async function loop() {
      while (!stopped) {
        const started = Date.now();
        const sample = await takeSample();
        if (stopped) return;
        if (sample) handle(sample);
        if (__DEV__) console.log(`[scan] one look took ${Date.now() - started} ms`);
        const wait = LOOP_GAP_MS - (Date.now() - started);
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      }
    }

    loop();
    return () => {
      stopped = true;
    };
  }, [cameraReady, paused, area, guide]);

  // All 6 faces: work out the colors and how each face was turned, then open Review.
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => {
      const scanned = scannedRef.current;
      const raw = {} as Record<FaceLetter, RGB[]>;
      for (const face of FACE_ORDER) raw[face] = scanned[CENTER_NAMES[face]]!.rgb;

      const named = classifyByCenters(raw, CENTER_NAMES);
      const result = findOrientation(named);
      const turned = <T,>(faces: Record<FaceLetter, T[]>) =>
        Object.fromEntries(
          FACE_ORDER.map((face) => [face, rotateFace(faces[face], result.rotations[face])]),
        ) as Record<FaceLetter, T[]>;

      setScan({
        rawFaces: turned(raw),
        finalFaces: turned(named),
        status: result.status,
        checkFaces: result.checkFaces,
      });
      router.replace("/review");
    }, FINISH_MS);
    return () => clearTimeout(timer);
  }, [finished, setScan]);

  // Tap a face in the map: forget it, so it can be scanned again.
  function rescan(face: FaceLetter) {
    const color = CENTER_NAMES[face];
    if (!scannedRef.current[color] || finished) return;
    const next = { ...scannedRef.current };
    delete next[color];
    scannedRef.current = next;
    orderRef.current = orderRef.current.filter((c) => c !== color);
    if (lastRef.current === color) lastRef.current = null;
    setFaces(next);
    setStatus(`Show the ${color.toUpperCase()} face again`);
  }

  function shutter() {
    manualRef.current = true;
    setStatus("Taking a photo…");
  }

  // The map shows each scanned face where its center color belongs.
  const mapFaces: Partial<Record<FaceLetter, ColorName[]>> = {};
  for (const [color, face] of Object.entries(faces)) {
    mapFaces[FACE_OF_COLOR[color as ColorName]] = face.guesses;
  }
  const done = Object.keys(faces) as ColorName[];
  const cell = guide / 3;
  const gridColor = flash ? GREEN : progress > 0 ? YELLOW : "#FFFFFF";

  return (
    <View style={styles.screen}>
      {/* Top 70%: the camera. */}
      <View style={styles.cameraArea} onLayout={onLayout}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          animateShutter={false}
          onCameraReady={() => setCameraReady(true)}
        />

        {/* The guide: dark around it, a 3x3 grid inside, live colors on top. */}
        {guide > 0 && (
          <View style={[StyleSheet.absoluteFill, styles.centered]} pointerEvents="none">
            <View
              style={[
                styles.guide,
                { width: guide, height: guide, borderColor: gridColor },
                flash && styles.guideFlash,
              ]}
            >
              {[0, 1, 2].map((r) => (
                <View key={r} style={styles.guideRow}>
                  {[0, 1, 2].map((c) => {
                    const color = live?.[r * 3 + c];
                    return (
                      <View key={c} style={[styles.guideCell, styles.centered]}>
                        {color && (
                          <View
                            style={[
                              styles.dot,
                              {
                                width: cell * 0.32,
                                height: cell * 0.32,
                                borderRadius: cell * 0.16,
                                backgroundColor: CUBE_COLORS[COLOR_LETTER[color]],
                              },
                            ]}
                          />
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* "Hold still" bar under the grid. */}
            <View
              style={[
                styles.holdTrack,
                { top: area.height / 2 + guide / 2 + 12, width: guide, opacity: progress > 0 ? 1 : 0 },
              ]}
            >
              <View style={[styles.holdFill, { width: guide * progress }]} />
            </View>
          </View>
        )}

        {/* Top: back button, the 6 face dots, and one status line. */}
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
            onPress={() => router.back()}
            aria-label="Back to Home"
          >
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <View style={styles.banner}>
            <ProgressDots done={done} />
            <Text style={styles.status} numberOfLines={1}>
              {status}
            </Text>
          </View>
        </View>

        {/* Small shutter button: a fallback when auto-capture doesn't fire. */}
        <Pressable
          style={({ pressed }) => [
            styles.shutter,
            (pressed || !cameraReady || paused) && { opacity: 0.5 },
          ]}
          onPress={shutter}
          disabled={!cameraReady || paused}
          aria-label="Take photo"
        >
          <View style={styles.shutterInner} />
        </Pressable>

        {turn && <TurnAnimation from={turn.from} hint={turn.hint} onDone={() => setTurn(null)} />}
      </View>

      {/* Bottom 30%: the faces scanned so far. */}
      <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <CubeMap faces={mapFaces} sticker={14} onFacePress={rescan} />
        <Text style={styles.hint}>
          {done.length === 0 ? "Scanned faces appear here." : "Tap a face to scan it again."}
        </Text>
      </View>
    </View>
  );
}

function PermissionMessage({ canAskAgain, onAllow }: { canAskAgain: boolean; onAllow: () => void }) {
  // If the user said "no" before, the phone will not ask again:
  // they have to turn the camera on in the Settings app.
  const openSettings = !canAskAgain && Platform.OS !== "web";

  return (
    <SafeAreaView style={[styles.permissionScreen, styles.centered]}>
      <View style={styles.permissionCard}>
        <Text style={styles.permissionTitle}>Camera needed</Text>
        <Text style={styles.permissionText}>
          {canAskAgain
            ? "The app uses your camera to read the colors of your cube. Photos stay on your phone."
            : "Camera access is turned off for this app. Turn it on in Settings to scan your cube."}
        </Text>
        {(canAskAgain || openSettings) && (
          <Pressable
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
            onPress={openSettings ? () => Linking.openSettings() : onAllow}
          >
            <Text style={styles.buttonText}>{openSettings ? "Open settings" : "Allow camera"}</Text>
          </Pressable>
        )}
        <Pressable onPress={() => router.back()} style={styles.linkButton}>
          <Text style={styles.linkText}>Back to Home</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#000000",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  cameraArea: {
    flex: 7,
    overflow: "hidden",
  },
  guide: {
    borderWidth: 3,
    borderRadius: 12,
    // A huge shadow-like border darkens everything outside the guide.
    boxShadow: "0 0 0 2000px rgba(0, 0, 0, 0.35)",
  },
  guideFlash: {
    borderWidth: 6,
  },
  guideRow: {
    flex: 1,
    flexDirection: "row",
  },
  guideCell: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: "rgba(255, 255, 255, 0.7)",
  },
  dot: {
    // White ring plus a thin dark outline, so the dot shows on any sticker.
    borderWidth: 2,
    borderColor: "#FFFFFF",
    boxShadow: "0 0 0 1.5px #1B1B3A",
  },
  holdTrack: {
    position: "absolute",
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255, 255, 255, 0.35)",
    overflow: "hidden",
  },
  holdFill: {
    height: 5,
    backgroundColor: YELLOW,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    fontSize: 30,
    lineHeight: 32,
    fontWeight: "600",
    color: theme.text,
    marginTop: -3,
  },
  banner: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 6,
  },
  status: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.text,
  },
  shutter: {
    position: "absolute",
    right: 20,
    bottom: 36, // the panel below covers the last 20 points
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
  },
  panel: {
    flex: 3,
    backgroundColor: theme.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20, // the panel slightly covers the camera's bottom corners
    paddingHorizontal: 16,
    paddingTop: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  hint: {
    fontSize: 14,
    color: theme.textMuted,
  },
  button: {
    marginTop: 20,
    alignSelf: "stretch",
    backgroundColor: theme.text,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
  },
  permissionScreen: {
    flex: 1,
    backgroundColor: theme.background,
    padding: 24,
  },
  permissionCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 24,
    alignItems: "center",
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: theme.text,
  },
  permissionText: {
    marginTop: 10,
    fontSize: 16,
    color: theme.textMuted,
    textAlign: "center",
  },
  linkButton: {
    marginTop: 14,
    padding: 6,
  },
  linkText: {
    fontSize: 16,
    color: theme.textMuted,
    textDecorationLine: "underline",
  },
});
