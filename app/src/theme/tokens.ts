/**
 * The palette. Nothing else in the app may declare a literal colour, which is
 * enforced by `npm run lint:hex`.
 *
 * Light only. There is no dark mode in v1 and no `useColorScheme` anywhere,
 * which is why this is a single frozen object rather than a map of themes. The
 * shape is kept so a second palette can be added later without touching call
 * sites.
 *
 * Two rules are asserted mechanically in __tests__/palette.test.ts:
 *
 *   1. No pure white and no pure black.
 *   2. The screen must survive being read in greyscale, so `accent` and
 *      `ember` still clear the non text contrast floor once desaturated.
 *
 * Accent carries state, never decoration.
 */
export type ColorToken = "bg" | "surface" | "ink" | "muted" | "line" | "accent" | "ember";

export type Hex = `#${string}`;

export const colors: Readonly<Record<ColorToken, Hex>> = Object.freeze({
  /** App background. A faint chlorophyll tint, not a grey. */
  bg: "#F1F4F0",
  /** Cards and sheets. Sits just above bg without becoming white. */
  surface: "#FAFBF8",
  /** Primary text. A deep evergreen black, never #000000. */
  ink: "#141E19",
  /**
   * Secondary text and labels.
   *
   * The spec gives #6C7A73. That measures 4.06:1 on bg and 4.33:1 on surface,
   * both under the 4.5:1 floor for normal text, and this token is used for
   * real reading copy at 13 and 15. Darkened 8 percent along the same hue to
   * #63706A, which measures 4.67 and 4.98. The shift is barely perceptible and
   * the palette tests now hold the floor.
   */
  muted: "#63706A",
  /** Hairlines and dividers. Visible, deliberately below text contrast. */
  line: "#DDE3DC",
  /** Progress, completion, positive delta. State only. */
  accent: "#146B47",
  /** Deficit overrun, missed target, destructive. */
  ember: "#B4531C",
});

export type Theme = {
  colors: typeof colors;
};

export const theme: Theme = Object.freeze({ colors });
