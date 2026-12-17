// Loads the solver's tables file (assets/solver-tables.bin) once.
// Call prepareSolver() early (the app does it on start); the Solution screen
// waits for the same promise, so the file is only read once.

import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { Platform } from "react-native";

import { setSolverTables } from "@/logic/solverTables";

import tablesFile from "../../assets/solver-tables.bin";

let loading: Promise<void> | null = null;

async function load() {
  const asset = await Asset.fromModule(tablesFile).downloadAsync();
  // On a phone the file is on the device; on the web we fetch it from the server.
  const bytes =
    Platform.OS === "web"
      ? await (await fetch(asset.uri)).arrayBuffer()
      : await new File(asset.localUri ?? asset.uri).arrayBuffer();
  setSolverTables(bytes);
}

export function prepareSolver(): Promise<void> {
  if (!loading) {
    loading = load();
    // If it failed, the next call tries again.
    loading.catch(() => (loading = null));
  }
  return loading;
}
