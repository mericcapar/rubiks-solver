import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { theme } from "@/constants/theme";

// Placeholder: Phase 5 shows the solving moves here, step by step.
export default function Solution() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Ready to solve!</Text>
      <Text style={styles.subtitle}>
        Your cube passed all the checks. The step-by-step moves come in the next phase.
      </Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
        onPress={() => router.back()}
      >
        <Text style={styles.buttonText}>Back to colors</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.background,
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: theme.text,
  },
  subtitle: {
    marginTop: 12,
    fontSize: 17,
    color: theme.textMuted,
    textAlign: "center",
  },
  button: {
    marginTop: 32,
    backgroundColor: theme.text,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },
});
