import { useMemo } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { Canvas, Fill, Shader, Skia, useClock } from "@shopify/react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import { useTheme } from "@/theme/ThemeProvider";
import { GLOW_SKSL } from "./shader";

/**
 * Layer 3 of the background: the living part.
 *
 * It is a module of its own, and a default export, because this is the ONLY
 * file in the app that imports Skia. On web the Skia module reads CanvasKit off
 * the global at import time, so it cannot be evaluated until the WASM has
 * landed. Keeping it isolated means `glow-layer.web.tsx` can hold it behind a
 * dynamic import while `glow-layer.tsx` imports it plainly on a device, and the
 * five layer stack is written once either way.
 *
 * It takes no props deliberately. Everything it needs is theme and viewport,
 * both of which it can read, so the wrapper on each platform stays a one liner.
 */

/* Compiled once, lazily. A shader syntax error then surfaces as a missing glow
   rather than as a white screen at launch. */
let cached: ReturnType<typeof Skia.RuntimeEffect.Make> | null | undefined;

function glowEffect() {
  if (cached !== undefined) return cached;
  cached = Skia.RuntimeEffect?.Make ? Skia.RuntimeEffect.Make(GLOW_SKSL) : null;
  return cached;
}

function rgba(hex: string, alpha: number): [number, number, number, number] {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  return [r, g, b, alpha];
}

export default function Glow() {
  const { t } = useTheme();
  const { width, height } = useWindowDimensions();
  const clock = useClock();
  const effect = glowEffect();

  /* The lobe alphas live here rather than in the shader so the two themes can
     differ in weight as well as in hue. */
  const colours = useMemo(
    () => ({
      /*
        Light weights retuned with the dawn ramp (see tokens.ts): gold and
        peach carry the field, pink is the blush, and blue drops to a trace.
        At 0.45 the blue lobe greyed the whole upper half, which was the
        single biggest gap against the reference.
      */
      c0: rgba(t.glow.pink, t.name === "dark" ? 0.34 : 0.5),
      c1: rgba(t.glow.blue, t.name === "dark" ? 0.3 : 0.16),
      c2: rgba(t.glow.gold, t.name === "dark" ? 0.28 : 0.62),
      c3: rgba(t.glow.peach, t.name === "dark" ? 0.26 : 0.55),
      base: rgba(t.bg.base, 1),
    }),
    [t],
  );

  const uniforms = useDerivedValue(() => ({
    u_resolution: [width, height],
    /* Seconds. The clock is milliseconds and the periods in the shader are in
       seconds, which is the readable unit for something this slow. */
    u_time: clock.value / 1000,
    u_c0: colours.c0,
    u_c1: colours.c1,
    u_c2: colours.c2,
    u_c3: colours.c3,
    u_sigma: t.glow.sigma,
    u_opacity: t.glow.opacity,
    u_screen: t.glow.screen,
    u_base: colours.base,
  }));

  if (!effect) return null;

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
