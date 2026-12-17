import { useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { CUBE_COLORS } from "@/components/CubeFace";
import { theme } from "@/constants/theme";
import { COLOR_LETTER, type ColorName } from "@/logic/colors";

type Props = {
  colors: ColorName[]; // the 9 stickers of the face
  selected: number | null; // the sticker being changed (0-8), if any
  marked: number[]; // stickers with a problem: they get a dot
  onStickerPress: (index: number) => void;
  onTurn: () => void; // turn the whole face a quarter turn clockwise
  size?: number; // size of one sticker
};

// One face, big enough to tap each sticker. The center can't be changed:
// it decides which color the face is.
export default function FaceEditor({ colors, selected, marked, onStickerPress, onTurn, size = 54 }: Props) {
  const gap = Math.round(size / 9);
  // 0 = still. When the face turns we jump to -1 (a quarter turn back) and
  // slide to 0, so the new stickers look like they turned into place.
  const [turn] = useState(() => new Animated.Value(0));

  function turnFace() {
    onTurn();
    turn.setValue(-1);
    Animated.timing(turn, {
      toValue: 0,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  const rotate = turn.interpolate({ inputRange: [-1, 0], outputRange: ["-90deg", "0deg"] });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.face, { padding: gap, gap, transform: [{ rotate }] }]}>
        {[0, 1, 2].map((r) => (
          <View key={r} style={{ flexDirection: "row", gap }}>
            {[0, 1, 2].map((c) => {
              const i = r * 3 + c;
              const isCenter = i === 4;
              return (
                <Pressable
                  key={c}
                  disabled={isCenter}
                  onPress={() => onStickerPress(i)}
                  aria-label={isCenter ? `Center, ${colors[i]}, can't change` : `Sticker ${i + 1}, ${colors[i]}`}
                  aria-selected={selected === i}
                  style={({ pressed }) => [
                    styles.sticker,
                    {
                      width: size,
                      height: size,
                      borderRadius: size / 6,
                      backgroundColor: CUBE_COLORS[COLOR_LETTER[colors[i]]],
                    },
                    selected === i && styles.selected,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  {marked.includes(i) && <View style={styles.mark} />}
                  {isCenter && <Text style={[styles.lock, colors[i] === "white" && styles.lockDark]}>🔒</Text>}
                </Pressable>
              );
            })}
          </View>
        ))}
      </Animated.View>

      <Pressable
        onPress={turnFace}
        style={({ pressed }) => [styles.turnButton, pressed && { opacity: 0.7 }]}
        aria-label="Turn this face a quarter turn clockwise"
      >
        <Text style={styles.turnIcon}>↻</Text>
        <Text style={styles.turnText}>Turn face</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 12,
  },
  face: {
    backgroundColor: theme.text,
    borderRadius: 14,
  },
  sticker: {
    alignItems: "center",
    justifyContent: "center",
  },
  selected: {
    // White ring around the sticker, on the dark face background.
    outlineColor: "#FFFFFF",
    outlineWidth: 3,
    outlineOffset: 2,
    outlineStyle: "solid",
    transform: [{ scale: 1.06 }],
  },
  mark: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: theme.text,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  lock: {
    fontSize: 14,
    opacity: 0.55,
  },
  lockDark: {
    opacity: 0.4,
  },
  turnButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.card,
    borderWidth: 2,
    borderColor: theme.border,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 18,
  },
  turnIcon: {
    fontSize: 20,
    fontWeight: "bold",
    color: theme.text,
  },
  turnText: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.text,
  },
});
