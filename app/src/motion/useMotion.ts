import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useSettings } from "@/state/settingsStore";

/**
 * Every duration and every travel distance in the app passes through here.
 *
 * `reduced` merges the OS setting with the user's own toggle, so either one
 * turns motion off. Opacity still animates when reduced; only positional
 * movement and spring settle are suppressed, which is the distinction the
 * accessibility guidance actually draws.
 */

/** Every timing value in the app, in one place so they cannot drift. */
export const TIMING = {
  /** Default transition. Tab changes, fades. */
  base: 200,
  /** Sheet presentation and dismissal. */
  sheet: 280,
  /** The Day Bar filling on first paint. */
  dayBarFill: 600,
  /** Set row acknowledging a completed set. */
  setComplete: 160,
  /** The PR mark fading in. Slow on purpose, it should be noticed late. */
  personalRecord: 400,
} as const;

/**
 * Spring configs.
 *
 * Cobalt bans springs outright in lint. This app requires them, for the Day
 * Bar settle and for sheet presentation, so they live here instead and every
 * spring in the app shares these numbers.
 */
export const SPRING = {
  /** The Day Bar settling when a day closes. Visible, but it must not bounce. */
  daySettle: { damping: 18, stiffness: 140, mass: 1 },
  /** Sheets and modals. */
  sheet: { damping: 22, stiffness: 200, mass: 1 },
} as const;

export type Motion = {
  reduced: boolean;
  /** Collapses to 0 when reduced. */
  duration: (ms: number) => number;
  /** Collapses to 0 when reduced. */
  translate: (px: number) => number;
  /**
   * Spring config, or null when reduced. A null config is the caller's cue to
   * set the value instantly rather than to fall back to a timing curve.
   */
  spring: <T>(config: T) => T | null;
};

export function useMotion(): Motion {
  const userReduce = useSettings((s) => s.reduceMotion);
  const [osReduce, setOsReduce] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setOsReduce(value);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOsReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const reduced = userReduce || osReduce;

  return {
    reduced,
    duration: (ms) => (reduced ? 0 : ms),
    translate: (px) => (reduced ? 0 : px),
    spring: (config) => (reduced ? null : config),
  };
}
