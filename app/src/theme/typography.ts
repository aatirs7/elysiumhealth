import type { TextStyle } from "react-native";

/**
 * The type scale. Three families, and nothing outside the six sizes the spec
 * fixes: 48, 32, 22, 17, 15, 13.
 *
 * Each weight is registered as its own family name and `fontWeight` is never
 * set anywhere in the app. On iOS, combining a custom fontFamily with
 * fontWeight synthesises bolding or silently picks the wrong face.
 */
export const FONTS = {
  /** Metrics and display numerals. The signature. */
  displayRegular: "InstrumentSerif_400Regular",
  uiRegular: "Inter_400Regular",
  uiSemiBold: "Inter_600SemiBold",
  /** Set and log data only. Never body copy. */
  monoRegular: "IBMPlexMono_400Regular",
  monoMedium: "IBMPlexMono_500Medium",
} as const;

export type TextVariant =
  | "metricXL"
  | "metric"
  | "screenHeading"
  | "body"
  | "bodySmall"
  | "label"
  | "button"
  | "mono"
  | "monoSmall";

type Spec = {
  family: string;
  size: number;
  /** Tracking as specified, in em. Converted to points by build(). */
  em: number;
  lineHeightRatio: number;
  uppercase?: true;
  tabular?: true;
};

const SPECS: Record<TextVariant, Spec> = {
  /** Calorie counts, the big number on Today. */
  metricXL: { family: FONTS.displayRegular, size: 48, em: -0.02, lineHeightRatio: 1.05, tabular: true },
  /** Secondary metrics: weight, steps, session volume. */
  metric: { family: FONTS.displayRegular, size: 32, em: -0.02, lineHeightRatio: 1.1, tabular: true },
  screenHeading: { family: FONTS.displayRegular, size: 22, em: -0.01, lineHeightRatio: 1.2 },
  body: { family: FONTS.uiRegular, size: 17, em: 0, lineHeightRatio: 1.5 },
  bodySmall: { family: FONTS.uiRegular, size: 15, em: 0, lineHeightRatio: 1.45 },
  label: { family: FONTS.uiSemiBold, size: 13, em: 0.06, lineHeightRatio: 1.2, uppercase: true },
  button: { family: FONTS.uiSemiBold, size: 17, em: 0, lineHeightRatio: 1.2 },
  /** Set rows: weight, reps, RPE. Tabular so columns align without a grid. */
  mono: { family: FONTS.monoRegular, size: 15, em: 0, lineHeightRatio: 1.4, tabular: true },
  monoSmall: { family: FONTS.monoRegular, size: 13, em: 0, lineHeightRatio: 1.4, tabular: true },
};

function build(s: Spec): TextStyle {
  return {
    fontFamily: s.family,
    fontSize: s.size,
    lineHeight: Math.round(s.size * s.lineHeightRatio),
    // React Native letterSpacing is in points, the spec states em.
    letterSpacing: Number((s.size * s.em).toFixed(2)),
    ...(s.uppercase ? { textTransform: "uppercase" as const } : null),
    ...(s.tabular ? { fontVariant: ["tabular-nums" as const] } : null),
  };
}

export const textStyles = Object.fromEntries(
  (Object.keys(SPECS) as TextVariant[]).map((k) => [k, build(SPECS[k])]),
) as Record<TextVariant, TextStyle>;

/**
 * Dynamic Type would break the set row rhythm and the Day Bar's fixed height,
 * so display and mono variants are capped. Body and label scale freely, since
 * those are the ones a person actually needs bigger.
 */
export const MAX_SCALE: Partial<Record<TextVariant, number>> = {
  metricXL: 1.3,
  metric: 1.3,
  screenHeading: 1.3,
  mono: 1.2,
  monoSmall: 1.2,
};

/** The sizes the spec allows. Asserted in the palette test file. */
export const ALLOWED_SIZES = [48, 32, 22, 17, 15, 13] as const;
export const SPEC_LIST = SPECS;
