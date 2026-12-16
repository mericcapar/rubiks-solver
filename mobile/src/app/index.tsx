import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AnimatedCubeFace from "@/components/AnimatedCubeFace";
import { CUBE_COLORS } from "@/components/CubeFace";
import { theme } from "@/constants/theme";

// The 3 steps we show under "How it works", each with a cube color.
const STEPS = [
  { text: "Scan all 6 faces with your camera.", color: CUBE_COLORS.R },
  { text: "Check the colors look right.", color: CUBE_COLORS.B },
  { text: "Follow the moves, one step at a time.", color: CUBE_COLORS.G },
];

// The 6 colors for the thin stripe under the title.
const STRIPE = ["R", "O", "Y", "G", "B", "W"];

// Phase 2: the Home screen.
export default function Home() {
  return (
    <SafeAreaView style={styles.safeArea}>
      {/* ScrollView: if the screen is short, the user can still reach the button. */}
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* maxWidth: on wide screens (tablets, web) the content stays a nice size. */}
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Cube Solver</Text>
            <View style={styles.stripe}>
              {STRIPE.map((letter) => (
                <View
                  key={letter}
                  style={[styles.stripePart, { backgroundColor: CUBE_COLORS[letter] }]}
                />
              ))}
            </View>
            <Text style={styles.subtitle}>Solve your Rubik&apos;s Cube, step by step.</Text>
          </View>

          <AnimatedCubeFace size={52} gap={6} />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>How it works</Text>
            {STEPS.map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: step.color }]}>
                  <Text style={styles.stepNumberText}>{i + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step.text}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={() => router.push("/scan")}
          >
            <Text style={styles.buttonText}>Scan my cube</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.background,
  },
  scroll: {
    flexGrow: 1,
    alignItems: "center",
    padding: 24,
  },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 28,
  },
  header: {
    alignItems: "center",
  },
  title: {
    fontSize: 42,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: theme.text,
    // A soft blue glow under the letters: the "subtle effect".
    textShadowColor: "rgba(0, 81, 186, 0.25)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  stripe: {
    flexDirection: "row",
    marginTop: 8,
    borderRadius: 3,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.border,
  },
  stripePart: {
    width: 22,
    height: 6,
  },
  subtitle: {
    marginTop: 12,
    fontSize: 17,
    color: theme.textMuted,
    textAlign: "center",
  },
  card: {
    width: "100%",
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: theme.text,
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  stepNumberText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  stepText: {
    flex: 1,
    fontSize: 16,
    color: theme.text,
  },
  button: {
    width: "100%",
    backgroundColor: theme.text,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
  },
});
