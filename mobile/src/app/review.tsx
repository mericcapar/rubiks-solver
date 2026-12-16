import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import CubeMap from "@/components/CubeMap";
import { theme } from "@/constants/theme";
import { useCube } from "@/state/CubeContext";

const MESSAGES = {
  ok: "Looks good! Here are the colors we read.",
  unsure: "Check the highlighted faces: we couldn't tell how they were turned.",
  invalid: "Some colors look wrong on the highlighted faces.",
};

// Placeholder: Phase 4 adds tapping a sticker to fix its color,
// turning a face, and the full checks.
export default function Review() {
  const { scan } = useCube();

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Your cube</Text>
      <Text style={[styles.subtitle, scan && scan.status !== "ok" && styles.warning]}>
        {scan ? MESSAGES[scan.status] : "Nothing scanned yet."}
      </Text>

      {scan && (
        <View style={styles.map}>
          <CubeMap faces={scan.finalFaces} highlight={scan.checkFaces} sticker={18} />
        </View>
      )}

      <Pressable
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
        onPress={() => router.replace("/scan")}
      >
        <Text style={styles.buttonText}>Scan again</Text>
      </Pressable>
      <Pressable onPress={() => router.dismissAll()} style={styles.link}>
        <Text style={styles.linkText}>Back to Home</Text>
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
  warning: {
    color: "#C41E3A",
    fontWeight: "600",
  },
  map: {
    marginTop: 28,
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
  link: {
    marginTop: 14,
    padding: 6,
  },
  linkText: {
    fontSize: 16,
    color: theme.textMuted,
    textDecorationLine: "underline",
  },
});
