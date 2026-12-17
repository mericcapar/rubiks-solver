import { Pressable, StyleSheet, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import { theme } from "@/constants/theme";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";

const COLORS: ColorName[] = ["white", "yellow", "red", "orange", "green", "blue"];

type Props = {
  current: ColorName; // the color of the chosen sticker (gets a ring)
  onPick: (color: ColorName) => void;
  size?: number; // size of one color dot
};

// The 6 cube colors as round buttons.
export default function ColorPalette({ current, onPick, size = 40 }: Props) {
  return (
    <View style={styles.row}>
      {COLORS.map((color) => (
        <Pressable
          key={color}
          onPress={() => onPick(color)}
          aria-label={color}
          aria-selected={current === color}
          style={({ pressed }) => [
            styles.ring,
            current === color && styles.ringOn,
            pressed && { transform: [{ scale: 0.9 }] },
          ]}
        >
          <View
            style={[
              styles.dot,
              { width: size, height: size, backgroundColor: CUBE_COLORS[COLOR_LETTER[color]] },
            ]}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 4,
  },
  ring: {
    // The ring is invisible unless this is the current color.
    padding: 2,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: "transparent",
  },
  ringOn: {
    borderColor: theme.accent,
  },
  dot: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#C9CCD8", // so the white dot shows on the white background
  },
});
