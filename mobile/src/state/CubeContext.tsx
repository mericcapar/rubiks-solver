// Shared app state: what we scanned, so every screen can use it.
// (The solution will be added here in Phase 5.)

import { createContext, type ReactNode, use, useState } from "react";

import type { ColorName, RGB } from "@/logic/colors";
import type { OrientationResult } from "@/logic/orientation";
import type { FaceLetter } from "@/logic/scanSteps";

type ScanResult = {
  rawFaces: Record<FaceLetter, RGB[]>; // the 9 measured colors of each face (turned the right way)
  finalFaces: Record<FaceLetter, ColorName[]>; // the 9 color names of each face (turned the right way)
  status: OrientationResult["status"]; // "ok", or "unsure"/"invalid" when the user must check
  checkFaces: FaceLetter[]; // the faces to check on the Review screen
};

type CubeState = {
  scan: ScanResult | null;
  setScan: (scan: ScanResult) => void;
  reset: () => void;
};

const CubeContext = createContext<CubeState | null>(null);

export function CubeProvider({ children }: { children: ReactNode }) {
  const [scan, setScan] = useState<ScanResult | null>(null);
  const value: CubeState = { scan, setScan, reset: () => setScan(null) };
  return <CubeContext value={value}>{children}</CubeContext>;
}

// Use this in a screen: const { scan } = useCube();
export function useCube(): CubeState {
  const state = use(CubeContext);
  if (!state) throw new Error("useCube() must be used inside <CubeProvider>");
  return state;
}
