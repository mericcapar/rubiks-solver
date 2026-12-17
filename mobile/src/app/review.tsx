import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import ColorPalette from "@/components/ColorPalette";
import { CUBE_COLORS } from "@/components/CubeFace";
import CubeMap from "@/components/CubeMap";
import FaceEditor from "@/components/FaceEditor";
import { theme } from "@/constants/theme";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";
import { rotateFace } from "@/logic/orientation";
import { CENTER_NAMES, type FaceLetter } from "@/logic/scanSteps";
import { checkCube } from "@/logic/solver";
import { useCube } from "@/state/CubeContext";

// What the scan found (shown until the user presses Solve).
const MESSAGES = {
  ok: "Here are the colors we read. Tap a face to check it.",
  unsure: "Check the highlighted faces: we couldn't tell how they were turned. Use “Turn face” to fix one.",
  invalid: "Some colors look wrong on the highlighted faces. Tap a sticker to fix its color.",
};

// Which center is on top when you look at each face the way the map shows it.
const TOP_OF: Record<FaceLetter, FaceLetter> = { U: "B", D: "F", F: "U", R: "U", B: "U", L: "U" };

// The biggest map sticker that lets the whole map (4 faces wide) fit in `width`.
// Map width = 4 faces + 3 spaces = 12 stickers + 22 gaps (see CubeMap).
function mapStickerSize(width: number): number {
  for (let size = 24; size > 6; size--) {
    const gap = Math.max(1, Math.round(size / 8));
    if (12 * size + 22 * gap <= width) return size;
  }
  return 6;
}

export default function Review() {
  const { scan, setScan } = useCube();
  const [face, setFace] = useState<FaceLetter>(scan?.checkFaces[0] ?? "F"); // face being edited
  const [sticker, setSticker] = useState<number | null>(null); // sticker being edited
  const [checked, setChecked] = useState(false); // true after the first "Solve" press
  const [mapWidth, setMapWidth] = useState(0); // measured, so the map fits any screen
  const insets = useSafeAreaInsets(); // space for the iPhone home bar at the bottom

  // Used to scroll the face into view when the color bar opens and makes the scroll area smaller.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0); // how far the page is scrolled
  const editorRef = useRef<ViewInstance>(null); // the face editor

  if (!scan) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.empty]}>
        <Text style={styles.title}>Nothing scanned yet</Text>
        <Pressable style={styles.button} onPress={() => router.replace("/scan")}>
          <Text style={styles.buttonText}>Scan your cube</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const faces = scan.finalFaces;
  // After the first Solve press, check again after every change,
  // so the user sees right away when the problem is fixed.
  const problem = checked ? checkCube(faces) : null;
  const marked = problem?.spots ?? [];

  function chooseFace(f: FaceLetter) {
    setFace(f);
    setSticker(null);
  }

  function pickColor(color: ColorName) {
    if (!scan || sticker === null) return;
    const stickers = [...faces[face]];
    stickers[sticker] = color;
    setScan({ ...scan, finalFaces: { ...faces, [face]: stickers } });
    setSticker(null); // done: close the color bar
  }

  // The scroll area changed size (the color bar opened or closed).
  // If the face being edited is now hidden behind the bar, scroll it back into view.
  // (Positions are measured on the screen right now, so they are always up to date.)
  function keepFaceVisible() {
    const list = scrollRef.current;
    const editor = editorRef.current;
    if (sticker === null || !list || !editor) return;
    list.measureInWindow((_x, listTop, _w, listHeight) => {
      editor.measureInWindow((_x2, top, _w2, height) => {
        const hidden = top + height - (listTop + listHeight); // how much of the face is behind the bar
        if (hidden > 0) list.scrollTo({ y: scrollY.current + hidden + 8, animated: true });
      });
    });
  }

  // Turn the whole face a quarter turn: for a face that was scanned the wrong way up.
  function turnFace() {
    if (!scan) return;
    setScan({
      ...scan,
      finalFaces: { ...faces, [face]: rotateFace(faces[face], 1) },
      rawFaces: { ...scan.rawFaces, [face]: rotateFace(scan.rawFaces[face], 1) },
    });
    setSticker(null);
  }

  function solve() {
    setChecked(true);
    if (checkCube(faces) === null) router.push("/solution");
  }

  let message = MESSAGES[scan.status];
  let messageStyle = scan.status === "ok" ? null : styles.warning;
  if (checked) {
    message = problem ? problem.message : "All checks passed! Tap Solve to see the moves.";
    messageStyle = problem ? styles.warning : styles.good;
  }

  const name = CENTER_NAMES[face];
  const top = CENTER_NAMES[TOP_OF[face]];

  return (
    // No bottom safe area here: the page scrolls under the home bar, and the color bar adds its own space.
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scroll, { paddingBottom: PAGE_PADDING + insets.bottom }]}
        scrollEventThrottle={16}
        onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
        onLayout={keepFaceVisible}
      >
        <View style={styles.content}>
          <Text style={styles.title}>Check your cube</Text>
          <Text style={[styles.message, messageStyle]} aria-live="polite">
            {message}
          </Text>

          <View style={styles.mapBox} onLayout={(e) => setMapWidth(e.nativeEvent.layout.width)}>
            {mapWidth > 0 && (
              <CubeMap
                faces={faces}
                highlight={scan.checkFaces}
                selected={face}
                marked={marked}
                sticker={mapStickerSize(mapWidth)}
                onFacePress={chooseFace}
              />
            )}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.chip, { backgroundColor: CUBE_COLORS[COLOR_LETTER[name]] }]} />
              <Text style={styles.cardTitle}>{name.toUpperCase()} face</Text>
              {/* The map's yellow outline is hidden by the blue one, so say it here. */}
              {scan.checkFaces.includes(face) && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Check this face</Text>
                </View>
              )}
            </View>
            <Text style={styles.hint}>
              Hold the cube with <Text style={styles.bold}>{name}</Text> facing you and{" "}
              <Text style={styles.bold}>{top}</Text> on top.
            </Text>

            <View ref={editorRef}>
              <FaceEditor
                colors={faces[face]}
                selected={sticker}
                marked={marked.filter(([f]) => f === face).map(([, i]) => i)}
                onStickerPress={setSticker}
                onTurn={turnFace}
              />
            </View>

            <Text style={styles.hint}>
              {sticker === null ? "Tap a sticker to change its color." : "Pick its color at the bottom."}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
            onPress={solve}
          >
            <Text style={styles.buttonText}>Solve</Text>
          </Pressable>
          <Pressable onPress={() => router.replace("/scan")} style={styles.link}>
            <Text style={styles.linkText}>Scan again</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* The color bar: always on screen (not inside the scroll area) while a sticker is chosen. */}
      {sticker !== null && (
        <View style={[styles.colorBar, { paddingBottom: 14 + insets.bottom }]}>
          <View style={styles.colorBarHeader}>
            <Text style={styles.colorBarTitle}>Pick the right color</Text>
            <Pressable onPress={() => setSticker(null)} style={styles.cancel}>
              <Text style={styles.linkText}>Cancel</Text>
            </Pressable>
          </View>
          <ColorPalette current={faces[face][sticker]} onPick={pickColor} />
        </View>
      )}
    </SafeAreaView>
  );
}

const PAGE_PADDING = 16; // space around the page, inside the scroll area

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.background,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  scroll: {
    flexGrow: 1,
    alignItems: "center",
    padding: PAGE_PADDING,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: theme.text,
  },
  message: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 22,
    color: theme.textMuted,
    textAlign: "center",
  },
  warning: {
    color: theme.danger,
    fontWeight: "600",
  },
  good: {
    color: theme.success,
    fontWeight: "600",
  },
  mapBox: {
    width: "100%",
    alignItems: "center",
    marginTop: 16,
    paddingVertical: 4, // room for the outline of the selected face
  },
  card: {
    width: "100%",
    marginTop: 16,
    padding: 14,
    gap: 12,
    alignItems: "center",
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  chip: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#C9CCD8",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: theme.text,
  },
  badge: {
    backgroundColor: "#FFD500",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "bold",
    color: theme.text,
  },
  hint: {
    fontSize: 15,
    color: theme.textMuted,
    textAlign: "center",
  },
  bold: {
    fontWeight: "bold",
    color: theme.text,
  },
  button: {
    marginTop: 20,
    alignSelf: "stretch",
    alignItems: "center",
    backgroundColor: theme.text,
    paddingVertical: 16,
    borderRadius: 14,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },
  link: {
    marginTop: 12,
    padding: 6,
  },
  linkText: {
    fontSize: 16,
    color: theme.textMuted,
    textDecorationLine: "underline",
  },
  colorBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 6,
    backgroundColor: theme.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: theme.border,
    // A soft shadow so the bar looks like it sits on top of the page.
    boxShadow: "0 -4px 16px rgba(27, 27, 58, 0.12)",
  },
  colorBarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cancel: {
    padding: 6,
  },
  colorBarTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: theme.text,
  },
});
