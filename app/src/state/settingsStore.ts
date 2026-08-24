import { create } from "zustand";

/**
 * User settings that gate behaviour rather than data.
 *
 * Deliberately not using zustand/middleware/persist: that middleware hydrates
 * asynchronously and rehydrates after first render, which would make the boot
 * gate lie about being ready. Persistence is wired explicitly once the local
 * store exists.
 */
export type SettingsState = {
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  /** Hour of the local day at which the day locks and writes daily_summary. */
  dayCutoffHour: number;
  hydrated: boolean;
  setHapticsEnabled: (value: boolean) => void;
  setReduceMotion: (value: boolean) => void;
  setDayCutoffHour: (hour: number) => void;
  markHydrated: () => void;
};

export const useSettings = create<SettingsState>((set) => ({
  hapticsEnabled: true,
  reduceMotion: false,
  dayCutoffHour: 4,
  hydrated: false,
  setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
  setReduceMotion: (reduceMotion) => set({ reduceMotion }),
  setDayCutoffHour: (dayCutoffHour) => set({ dayCutoffHour }),
  markHydrated: () => set({ hydrated: true }),
}));
