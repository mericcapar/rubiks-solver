import { StyleSheet, View } from "react-native";

// The 6 cube colors, by their one-letter name.
export const CUBE_COLORS: Record<string, string> = {
  W: "#FFFFFF", // white
  Y: "#FFD500", // yellow
  R: "#C41E3A", // red
  O: "#FF5800", // orange
  B: "#0051BA", // blue
  G: "#009E60", // green
};

type Props = {
  // 9 color letters, row by row (top-left to bottom-right).
  colors: string[];
  size?: number; // size of one sticker, in points
  gap?: number; // space between stickers
};

// Draws one still face of the cube as a 3x3 grid (we will use it later to
// show the scanned faces). We build 3 rows of 3 squares with fixed sizes on
// purpose: letting squares "wrap" or stretch broke the grid on some screens.
export default function CubeFace({ colors, size = 40, gap = 5 }: Props) {
  const rows = [colors.slice(0, 3), colors.slice(3, 6), colors.slice(6, 9)];

  return (
    <View style={[styles.face, { padding: gap, gap }]}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap }}>
          {row.map((letter, c) => (
            <View
              key={c}
              style={{
                width: size,
                height: size,
                borderRadius: size / 6,
                backgroundColor: CUBE_COLORS[letter],
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    alignSelf: "center",
    backgroundColor: "#1B1B3A",
    borderRadius: 14,
  },
});
