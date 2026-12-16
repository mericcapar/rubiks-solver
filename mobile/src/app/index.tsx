import { StyleSheet, Text, View } from "react-native";

// Phase 1: a simple "hello world" screen to check the app runs on your phone.
export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hello, Cube Solver!</Text>
      <Text style={styles.subtitle}>Phase 1 is running on your phone 🎉</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFB400",
    padding: 24,
  },
  title: {
    fontSize: 34,
    fontWeight: "bold",
    color: "#1B1B3A",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 12,
    fontSize: 18,
    color: "#1B1B3A",
    textAlign: "center",
  },
});
