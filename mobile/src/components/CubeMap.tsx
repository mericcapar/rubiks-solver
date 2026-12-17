import { Pressable, StyleSheet, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";
import type { Spot } from "@/logic/pieces";
import { CENTER_NAMES, type FaceLetter } from "@/logic/scanSteps";
import { theme } from "@/constants/theme";

// Where each face sits in the unfolded cube (column, row):
//        U
//     L  F  R  B
//        D
const POSITIONS: Record<FaceLetter, [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
};

const EMPTY = "#D5D8E3"; // a sticker we have not scanned yet

type Props = {
  faces: Partial<Record<FaceLetter, ColorName[]>>; // the faces we know so far
  highlight?: FaceLetter[]; // faces with a bright yellow outline
  selected?: FaceLetter; // the face being edited: a thick blue outline
  marked?: Spot[]; // stickers with a problem: they get a dot in the middle
  sticker?: number; // size of one sticker
  onFacePress?: (face: FaceLetter) => void; // if given, faces can be tapped
};

// The whole cube, unfolded flat. Faces not scanned yet are gray,
// except their center (we already know the center colors).
export default function CubeMap({
  faces,
  highlight = [],
  selected,
  marked = [],
  sticker = 10,
  onFacePress,
}: Props) {
  const gap = Math.max(1, Math.round(sticker / 8));
  const faceSize = 3 * sticker + 4 * gap;
  const space = gap * 2; // space between two faces

  return (
    <View
      style={{ width: 4 * faceSize + 3 * space, height: 3 * faceSize + 2 * space }}
      role="img"
      aria-label="Map of the scanned cube faces"
    >
      {(Object.keys(POSITIONS) as FaceLetter[]).map((face) => {
        const [col, row] = POSITIONS[face];
        const colors = faces[face];
        return (
          <Pressable
            key={face}
            disabled={!onFacePress}
            onPress={() => onFacePress?.(face)}
            aria-label={`${CENTER_NAMES[face]} face`}
            style={({ pressed }) => [
              styles.face,
              {
                left: col * (faceSize + space),
                top: row * (faceSize + space),
                width: faceSize,
                height: faceSize,
                padding: gap,
                gap,
                borderRadius: gap * 2,
              },
              highlight.includes(face) && styles.highlight,
              selected === face && styles.selected,
              pressed && { opacity: 0.6 },
            ]}
          >
            {[0, 1, 2].map((r) => (
              <View key={r} style={{ flexDirection: "row", gap }}>
                {[0, 1, 2].map((c) => {
                  const i = r * 3 + c;
                  const name = colors ? colors[i] : i === 4 ? CENTER_NAMES[face] : null;
                  const isMarked = marked.some(([f, j]) => f === face && j === i);
                  return (
                    <View
                      key={c}
                      style={[
                        styles.sticker,
                        {
                          width: sticker,
                          height: sticker,
                          borderRadius: sticker / 5,
                          backgroundColor: name ? CUBE_COLORS[COLOR_LETTER[name]] : EMPTY,
                        },
                      ]}
                    >
                      {isMarked && <View style={[styles.mark, { width: sticker / 2.5, height: sticker / 2.5 }]} />}
                    </View>
                  );
                })}
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    position: "absolute",
    backgroundColor: theme.text,
  },
  highlight: {
    // A bright outline around the face we are scanning now.
    outlineColor: "#FFD500",
    outlineWidth: 3,
    outlineStyle: "solid",
  },
  selected: {
    outlineColor: theme.accent,
    outlineWidth: 4,
    outlineStyle: "solid",
  },
  sticker: {
    alignItems: "center",
    justifyContent: "center",
  },
  mark: {
    // A dark dot with a white ring: easy to see on every sticker color.
    borderRadius: 999,
    backgroundColor: "#1B1B3A",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
});
