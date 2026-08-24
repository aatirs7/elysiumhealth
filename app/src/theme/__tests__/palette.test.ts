import { colors, type ColorToken } from "../tokens";
import { ALLOWED_SIZES, SPEC_LIST, textStyles, type TextVariant } from "../typography";

/**
 * The design rules, encoded as tests.
 *
 * The point is that a future palette edit has to consciously acknowledge what
 * it changes, rather than quietly drifting past a rule nobody reread. Contrast
 * and luminance are computed here from scratch so the file has no dependency
 * that could disagree with it.
 */

type Rgb = { r: number; g: number; b: number };

function toRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

/** WCAG relative luminance. */
function luminance({ r, g, b }: Rgb): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const la = luminance(toRgb(a));
  const lb = luminance(toRgb(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Rec. 709 greyscale, which is what a colour blind or greyscale view collapses to. */
function desaturate(hex: string): string {
  const { r, g, b } = toRgb(hex);
  const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const h = y.toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}

const TOKENS = Object.keys(colors) as ColorToken[];

describe("palette", () => {
  it("declares every token", () => {
    expect(TOKENS.sort()).toEqual(["accent", "bg", "ember", "ink", "line", "muted", "surface"]);
  });

  it.each(TOKENS)("%s is not pure white or pure black", (token) => {
    const value = colors[token].toUpperCase();
    expect(value).not.toBe("#FFFFFF");
    expect(value).not.toBe("#FFF");
    expect(value).not.toBe("#000000");
    expect(value).not.toBe("#000");
  });

  it.each(TOKENS)("%s is a six digit hex", (token) => {
    expect(colors[token]).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  describe("text contrast", () => {
    it.each(["bg", "surface"] as const)("ink on %s clears 7:1", (ground) => {
      expect(contrast(colors.ink, colors[ground])).toBeGreaterThanOrEqual(7);
    });

    it.each(["bg", "surface"] as const)("muted on %s clears 4.5:1", (ground) => {
      expect(contrast(colors.muted, colors[ground])).toBeGreaterThanOrEqual(4.5);
    });
  });

  describe("non text marks", () => {
    it.each(["accent", "ember"] as const)("%s on surface clears 3:1", (token) => {
      expect(contrast(colors[token], colors.surface)).toBeGreaterThanOrEqual(3);
    });

    it("line is visible against surface but stays under text contrast", () => {
      const c = contrast(colors.line, colors.surface);
      expect(c).toBeGreaterThan(1.1);
      expect(c).toBeLessThan(3);
    });

    it("surface separates from bg without becoming white", () => {
      expect(contrast(colors.surface, colors.bg)).toBeGreaterThan(1.02);
    });
  });

  /**
   * The spec's rule that a screen should be readable in greyscale. If accent
   * and ember collapse to the same tone, or drop below the non text floor once
   * desaturated, then state is being carried by hue alone.
   */
  describe("greyscale survival", () => {
    it.each(["accent", "ember"] as const)("%s still clears 3:1 on surface in greyscale", (token) => {
      expect(contrast(desaturate(colors[token]), desaturate(colors.surface))).toBeGreaterThanOrEqual(3);
    });

    /**
     * This pins a limitation rather than a goal.
     *
     * accent and ember desaturate to #565656 and #646464, which is 1.24:1 and
     * therefore indistinguishable. That is a property of two mid tone colours
     * that both have to read against a light ground, and it is not fixable by
     * nudging the hexes without one of them going pale.
     *
     * The consequence is the rule: anything that uses accent and ember to mean
     * opposite states of the SAME element must also vary something non
     * chromatic, fill against outline or a weight change. The Day Bar's
     * provisional segment does this with provisionalStroke.
     *
     * If this test ever starts failing because the ratio rose, that is good
     * news and the comment above should be revisited.
     */
    it("accent and ember are NOT separable in greyscale, so state needs redundant encoding", () => {
      expect(contrast(desaturate(colors.accent), desaturate(colors.ember))).toBeLessThan(1.5);
    });
  });

  /**
   * Pinned values. These are not independent assertions, they are a tripwire:
   * changing a hex should fail here and make someone look at the numbers above.
   */
  describe("pinned regressions", () => {
    it("holds known contrast ratios", () => {
      expect(contrast(colors.ink, colors.bg)).toBeCloseTo(15.4, 1);
      expect(contrast(colors.ink, colors.surface)).toBeCloseTo(16.45, 1);
      expect(contrast(colors.muted, colors.bg)).toBeCloseTo(4.67, 1);
      expect(contrast(colors.muted, colors.surface)).toBeCloseTo(4.98, 1);
      expect(contrast(colors.accent, colors.surface)).toBeCloseTo(6.27, 1);
      expect(contrast(colors.ember, colors.surface)).toBeCloseTo(4.82, 1);
    });
  });
});

describe("type scale", () => {
  const VARIANTS = Object.keys(SPEC_LIST) as TextVariant[];

  it.each(VARIANTS)("%s uses a size from the allowed scale", (variant) => {
    expect(ALLOWED_SIZES).toContain(SPEC_LIST[variant].size as (typeof ALLOWED_SIZES)[number]);
  });

  it.each(VARIANTS)("%s never sets fontWeight", (variant) => {
    expect(textStyles[variant]).not.toHaveProperty("fontWeight");
  });

  it.each(VARIANTS)("%s derives an integer line height", (variant) => {
    expect(Number.isInteger(textStyles[variant].lineHeight)).toBe(true);
  });
});
