import { dark, light, type, type Tokens } from "../tokens";

/**
 * The theme contract, as tests.
 *
 * The point is that a future retune has to consciously acknowledge what it
 * changes rather than quietly drifting past a rule nobody reread. Contrast is
 * computed here from scratch so the file has no dependency that could disagree
 * with it.
 *
 * Dark being an afterthought is the specific failure this file exists to
 * prevent, so every assertion runs over BOTH themes.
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

/** Rec. 709 greyscale, which is what a greyscale view collapses to. */
function desaturate(hex: string): string {
  const { r, g, b } = toRgb(hex);
  const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const h = y.toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}

const THEMES: [string, Tokens][] = [
  ["light", light],
  ["dark", dark],
];

describe("theme parity", () => {
  it("both themes declare exactly the same keys", () => {
    const walk = (o: object, prefix = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? walk(v as object, `${prefix}${k}.`)
          : [`${prefix}${k}`],
      );
    expect(walk(light).sort()).toEqual(walk(dark).sort());
  });

  it.each(THEMES)("%s names itself correctly", (name, t) => {
    expect(t.name).toBe(name);
  });

  it("the two themes are genuinely different, not one with the brightness moved", () => {
    expect(light.bg.base).not.toBe(dark.bg.base);
    expect(light.glow.screen).not.toBe(dark.glow.screen);
    expect(dark.grain).toBeGreaterThan(light.grain);
  });
});

describe.each(THEMES)("%s contrast", (_name, t) => {
  it("body text clears 7:1 on the base", () => {
    expect(contrast(t.text, t.bg.base)).toBeGreaterThanOrEqual(7);
  });

  it("secondary text clears 4.5:1 on the base", () => {
    expect(contrast(t.text2, t.bg.base)).toBeGreaterThanOrEqual(4.5);
  });

  it("the accent clears 3:1 on the base as a non text mark", () => {
    expect(contrast(t.accent, t.bg.base)).toBeGreaterThanOrEqual(3);
  });

  it("accent ink is legible on the accent, for a filled button", () => {
    expect(contrast(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("ember clears 3:1 on the base", () => {
    expect(contrast(t.ember, t.bg.base)).toBeGreaterThanOrEqual(3);
  });

  it("no pure white or pure black text or accent", () => {
    for (const value of [t.text, t.accent, t.bg.base]) {
      expect(value.toUpperCase()).not.toBe("#FFFFFF");
      expect(value.toUpperCase()).not.toBe("#000000");
    }
  });

  it("the accent survives greyscale as a non text mark", () => {
    expect(contrast(desaturate(t.accent), desaturate(t.bg.base))).toBeGreaterThanOrEqual(3);
  });
});

/**
 * Pinned. Not independent assertions, a tripwire: changing a hex should fail
 * here and make someone look at the numbers above.
 *
 * The dark accent is the one worth remembering. The spec's #146B47 measures
 * 2.94:1 on the dark base, below even the non text floor, so dark uses a
 * lifted evergreen instead of the same hex.
 */
describe("pinned regressions", () => {
  it("holds known ratios", () => {
    expect(contrast(light.accent, light.bg.base)).toBeCloseTo(6.03, 1);
    expect(contrast(dark.accent, dark.bg.base)).toBeCloseTo(7.57, 1);
    expect(contrast(light.text, light.bg.base)).toBeCloseTo(15.81, 1);
    expect(contrast(dark.text, dark.bg.base)).toBeCloseTo(17.14, 1);
  });

  it("the spec evergreen would have failed on dark, which is why it is not used there", () => {
    expect(contrast("#146B47", dark.bg.base)).toBeLessThan(3);
  });
});

describe("type scale", () => {
  it("only display variants use a custom family", () => {
    const custom = Object.entries(type).filter(([, v]) => "family" in v).map(([k]) => k);
    expect(custom.sort()).toEqual(["display", "displaySm", "mono", "monoSm", "title"]);
  });

  it("every variant has a line height at least its size", () => {
    for (const [, v] of Object.entries(type)) {
      expect(v.lineHeight).toBeGreaterThanOrEqual(v.size);
    }
  });

  it("large type tracks negative, small uppercase tracks positive", () => {
    expect(type.display.letterSpacing).toBeLessThan(0);
    expect(type.label.letterSpacing).toBeGreaterThan(0);
  });
});
