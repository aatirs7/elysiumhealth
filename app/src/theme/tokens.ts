/**
 * Every value the app is allowed to draw with, in both themes.
 *
 * Ported from elysiumse7en, which is the house design language. Its structure
 * is the important part: `light` and `dark` are both annotated `: Tokens`, so
 * a value present in one and missing in the other is a COMPILE ERROR. That is
 * what makes both themes first class structurally rather than as an intention,
 * and it is why dark is not an afterthought here.
 *
 * Nothing outside this folder may contain a hex literal, enforced by
 * `npm run lint:hex`. That one rule is what lets the whole app be retuned by
 * editing this file.
 *
 * What differs from elysiumse7en: the accent is ElysiumHealth's evergreen
 * rather than the parent's brass, and the light gradient is tilted from a warm
 * dawn toward the chlorophyll tint this app's spec asks for. The glow lobes are
 * kept exactly, because they are tuned and they are what makes the field read
 * as luminous rather than flat.
 */

export interface Glow {
  /** Premultiplied at use. The four pearlescent lobes. */
  pink: string;
  blue: string;
  gold: string;
  peach: string;
  /** Lobe radius as a fraction of the screen diagonal. */
  sigma: number;
  /** Overall strength of the glow layer. */
  opacity: number;
  /**
   * 0 composites the lobes over the base with normal alpha, 1 screens them.
   *
   * This is the real difference between the themes, and it is optical rather
   * than a brightness setting. On dark, light adds: screening is how a glow
   * behaves on a dark surface. On light, adding saturates toward white and
   * kills the chroma, so the lobes sit over the base at low alpha instead.
   * Anything else and dark reads as light with the brightness turned down.
   */
  screen: number;
}

export interface Tokens {
  name: "light" | "dark";
  statusBar: "light" | "dark";

  bg: {
    /** The flat backstop under everything. No cold start can flash past this. */
    base: string;
    gradient: readonly [string, string, string, string];
    gradientLocations: readonly [number, number, number, number];
  };

  glow: Glow;
  /** Tiny noise over everything. On dark this is what stops banding. */
  grain: number;

  card: {
    fill: string;
    /** For a card carrying small body text, where translucency costs legibility. */
    fillSolid: string;
    border: string;
    /** One lit pixel along the top edge, so a card reads as raised not outlined. */
    edge: string;
    shadowColor: string;
    shadowOpacity: number;
    shadowRadius: number;
    shadowOffsetY: number;
    blurTint: "systemThinMaterialLight" | "systemThinMaterialDark";
    blurIntensity: number;
  };

  text: string;
  text2: string;
  muted: string;

  accent: string;
  accentInk: string;
  accentDim: string;

  /** Overrun, missed target, destructive. */
  ember: string;
  /** Hairlines and dividers. */
  line: string;
}

export const light: Tokens = {
  name: "light",
  statusBar: "dark",

  bg: {
    base: "#F4F7F2",
    /*
      The parent's dawn, tilted green. Warm near white up top, a pale
      chlorophyll pass, then a soft gold rising from the floor. Blue survives
      only inside the glow lobes, never as a ramp stop, which is what keeps the
      field luminous rather than overcast.
    */
    gradient: ["#FCFDFA", "#F0F5EC", "#F5F4E6", "#E9F0DC"],
    gradientLocations: [0, 0.34, 0.62, 1],
  },

  glow: {
    pink: "#FFB0C4",
    blue: "#B9CCFF",
    gold: "#FFD08A",
    peach: "#FFBE96",
    sigma: 0.5,
    opacity: 0.9,
    screen: 0,
  },
  grain: 0.02,

  card: {
    fill: "rgba(255,255,255,0.72)",
    fillSolid: "rgba(255,255,255,0.86)",
    border: "rgba(255,255,255,0.90)",
    edge: "rgba(255,255,255,0.95)",
    /* Warm, not black. A black shadow on a warm near white reads as dirt. */
    shadowColor: "#1F1A14",
    shadowOpacity: 0.1,
    shadowRadius: 28,
    shadowOffsetY: 10,
    blurTint: "systemThinMaterialLight",
    blurIntensity: 26,
  },

  text: "#141E19",
  text2: "#4C5A53",
  muted: "#63706A",

  /** 5.93:1 on the light base. */
  accent: "#146B47",
  accentInk: "#FFFFFF",
  accentDim: "rgba(20,107,71,0.12)",

  ember: "#B4531C",
  line: "rgba(20,30,25,0.10)",
};

export const dark: Tokens = {
  name: "dark",
  statusBar: "light",

  bg: {
    base: "#0E0F11",
    gradient: ["#16151A", "#121319", "#101116", "#0C0D10"],
    gradientLocations: [0, 0.4, 0.72, 1],
  },

  glow: {
    pink: "#C4708E",
    blue: "#4E6BB0",
    gold: "#A8823E",
    peach: "#B8724E",
    sigma: 0.5,
    opacity: 0.75,
    screen: 1,
  },
  /* Higher than light, and load bearing rather than texture: a smooth dark
     gradient on an OLED bands visibly, and this is what breaks it up. */
  grain: 0.035,

  card: {
    fill: "rgba(28,30,36,0.55)",
    fillSolid: "rgba(24,26,31,0.78)",
    border: "rgba(255,255,255,0.10)",
    edge: "rgba(255,255,255,0.14)",
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 36,
    shadowOffsetY: 14,
    blurTint: "systemThinMaterialDark",
    /* Higher than light on purpose: a dark blur over a dark backdrop produces
       almost no visible difference at a low intensity. */
    blurIntensity: 42,
  },

  text: "#F4F2ED",
  text2: "#A6A39B",
  muted: "#6E6B63",

  /**
   * NOT the spec's #146B47. That measures 2.94:1 on this base, below even the
   * 3:1 floor for a non text mark, so it would disappear. Lifted to 7.57:1 on
   * the base and 6.58:1 on a card, which is the same evergreen with the
   * luminance dark actually needs.
   */
  accent: "#4FB587",
  accentInk: "#0E0F11",
  accentDim: "rgba(79,181,135,0.14)",

  ember: "#E0894F",
  line: "rgba(255,255,255,0.10)",
};

/** Shared by both themes. Geometry does not have a mood. */
export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  gutter: 24,
} as const;

/**
 * The type scale.
 *
 * `display` is Fraunces, and it is the one bold moment per screen. Everything
 * else is the platform face: SF is what an iOS app should read as, it carries
 * tabular figures for free, and the reason to override it here is the hero and
 * nothing else.
 *
 * `mono` is the exception this app adds: set and rep rows need tabular columns
 * that line up without a grid, which is the whole reason they are not a table.
 *
 * Tracking is size specific, never one value. Large display type reads loose
 * without negative tracking, small uppercase labels need positive.
 */
export const type = {
  display: { family: "Fraunces_700Bold", size: 44, lineHeight: 46, letterSpacing: -1.3 },
  displaySm: { family: "Fraunces_700Bold", size: 30, lineHeight: 34, letterSpacing: -0.7 },
  title: { family: "Fraunces_600SemiBold", size: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { size: 16, lineHeight: 22, letterSpacing: 0 },
  caption: { size: 13, lineHeight: 18, letterSpacing: 0 },
  label: { size: 12, lineHeight: 16, letterSpacing: 0.8 },
  mono: { family: "IBMPlexMono_400Regular", size: 15, lineHeight: 21, letterSpacing: 0 },
  monoSm: { family: "IBMPlexMono_400Regular", size: 13, lineHeight: 18, letterSpacing: 0 },
} as const;

export const themes = { light, dark } as const;
export type ThemeName = keyof typeof themes;
