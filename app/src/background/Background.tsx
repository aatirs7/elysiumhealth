import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/theme/ThemeProvider";
import { GlowLayer } from "./glow-layer";

/**
 * The signature. Five layers, and each one is removable downward on purpose.
 *
 *   1  a flat backstop        so nothing can ever flash white or black
 *   2  a linear gradient      static, native, free, and acceptable alone
 *   3  the Skia glow          the living part
 *   4  grain                  what stops dark from banding
 *   5  content                (the caller's children)
 *
 * The ladder is the insurance policy. If the glow ever costs too much on a real
 * device, layer 3 can be frozen to a still or deleted outright and what remains
 * is a soft four hue wash: not the signature, but not a failure either.
 * Everything above layer 2 is upside.
 *
 * Layer 3 arrives through `glow-layer`, which is platform split. This file
 * knows the stack; it does not know Skia.
 */
export function Background({ children }: { children?: React.ReactNode }) {
  const { t } = useTheme();

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg.base }]}>
      <LinearGradient
        colors={t.bg.gradient as unknown as [string, string, ...string[]]}
        locations={
          t.bg.gradientLocations as unknown as [number, number, ...number[]]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <GlowLayer />

      {/*
        Grain. A near invisible dither over the whole field, and on dark it is
        load bearing rather than texture: a smooth dark gradient on an OLED
        bands in visible steps, and this is what breaks the steps up. Drawn as a
        tiled semi transparent layer rather than a noise shader, because a
        second fullscreen pass to draw static noise would be the most expensive
        cheap thing in the app.
      */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: t.grain }]}
      >
        <View style={styles.grainCell} />
      </View>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  /* Placeholder for the tiled noise asset. Kept as a single flat cell until the
     device build proves whether banding is visible at all: adding a texture the
     screen does not need is how a background gets expensive for nothing. */
  grainCell: { flex: 1 },
});
