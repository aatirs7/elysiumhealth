/** Layout constants. Multiply, never guess. */

/** Base spacing unit. Every gap and inset is a multiple of this. */
export const UNIT = 8;
export const space = (n: number) => n * UNIT;

/** Safe horizontal margin. Screens inset by this, full bleed rows do not. */
export const MARGIN = 24;

export const RADIUS = {
  /** Small elements: chips, the rest ring cap, set row highlights. */
  sm: 4,
  /** Cards and sheets. */
  lg: 12,
  /** Full bleed surfaces that meet the screen edge. */
  none: 0,
} as const;

export const HAIRLINE = 1;

/**
 * The Day Bar.
 *
 * One horizontal bar segmented into calories in, calories out and net. It is
 * the signature element and the only animated thing on Today, so its geometry
 * lives here rather than inside the component, where it would drift the first
 * time the widget needs to match it.
 */
export const DAY_BAR = {
  height: 14,
  radius: 4,
  /** Gap between the three segments. Small enough to still read as one bar. */
  segmentGap: 2,
  /** Stroke width when a segment is provisional, drawn as outline not fill. */
  provisionalStroke: 1.5,
} as const;

/** Minimum tap target. Anything interactive clears this in both axes. */
export const TAP_TARGET = 44;
