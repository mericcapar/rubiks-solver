import { Stack } from "expo-router";

import { CubeProvider } from "@/state/CubeContext";

export default function RootLayout() {
  return (
    // CubeProvider shares the scanned cube with every screen.
    <CubeProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </CubeProvider>
  );
}
