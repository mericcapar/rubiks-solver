import { Stack } from "expo-router";
import { useEffect } from "react";

import { prepareSolver } from "@/lib/loadSolver";
import { CubeProvider } from "@/state/CubeContext";

export default function RootLayout() {
  // Start loading the solver now, so it is ready when the user reaches the Solution screen.
  // (If this fails, the Solution screen tries again and shows the problem.)
  useEffect(() => {
    prepareSolver().catch(() => {});
  }, []);

  return (
    // CubeProvider shares the scanned cube with every screen.
    <CubeProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </CubeProvider>
  );
}
