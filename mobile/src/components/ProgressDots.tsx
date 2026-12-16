import { StyleSheet, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";
import { ALL_COLORS } from "@/logic/scanGuide";

type Props = {
  done: ColorName[]; // the faces scanned so far (by center color)
  size?: number;
};

// 6 dots, one per face, in the center colors.
// An empty ring = still to scan; a filled dot = scanned.
export default function ProgressDots({ done, size = 16 }: Props) {
  return (
    <View
      style={styles.row}
      role="progressbar"
      aria-label={`${done.length} of 6 faces scanned`}
    >
      {ALL_COLORS.map((color) => {
        const hex = CUBE_COLORS[COLOR_LETTER[color]];
        const filled = done.includes(color);
        return (
          <View
            key={color}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: filled ? 1 : 2.5,
              // White needs a dark ring, or it disappears on a light background.
              borderColor: color === "white" ? "#1B1B3A" : hex,
              backgroundColor: filled ? hex : "transparent",
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
  },
});
