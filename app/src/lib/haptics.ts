import * as Haptics from "expo-haptics";
import { useSettings } from "@/state/settingsStore";

/**
 * The only module in the app that imports expo-haptics. Enforced by lint.
 *
 * The spec permits exactly three haptic events: set completion, logging food,
 * and closing a day. A single choke point is the only version of that rule
 * which survives contact with future work.
 *
 * Every call swallows rejection. Haptics reject on simulator, on web, and on
 * devices without a Taptic Engine, and a rejected promise here must never
 * surface to the user mid workout.
 */
const enabled = () => useSettings.getState().hapticsEnabled;

export const haptics = {
  /** Selection: tapping a set row, choosing a food, picking a template. */
  select() {
    if (!enabled()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },

  /** A set is marked complete. The most frequent haptic in the app. */
  setComplete() {
    if (!enabled()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },

  /** Food logged. */
  logFood() {
    if (!enabled()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },

  /** The day closed. Fires at most once a day. */
  dayClose() {
    if (!enabled()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },

  /**
   * A personal record, surfaced at set completion. Quiet on purpose: the spec
   * says a PR is never a modal, so this is the whole celebration.
   */
  personalRecord() {
    if (!enabled()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
};
