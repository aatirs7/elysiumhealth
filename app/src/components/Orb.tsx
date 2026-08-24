import { StyleSheet } from "react-native";
import { Canvas, Circle, RadialGradient, vec } from "@shopify/react-native-skia";

/**
 * The spine's one live element, at rest until the spine is wired.
 *
 * Its own module, and a default export, for the same reason `Glow` is: these
 * two files are the only places Skia is imported, so the web preview can hold
 * both behind a dynamic import while a device build imports them plainly. A
 * static Skia import anywhere else takes the browser page down before the first
 * render, which is how this shape was arrived at.
 */
export default function Orb({ colour }: { colour: string }) {
  return (
    <Canvas style={styles.orb}>
      <Circle cx={14} cy={14} r={14}>
        {/*
          The far stop is the SAME hue at zero alpha, not transparent black.
          Fading to `rgba(0,0,0,0)` interpolates through black on the way out,
          which on the light theme rendered the orb as a grey smudge instead of
          a glow. It is invisible on dark, which is what makes it worth naming.
        */}
        <RadialGradient c={vec(11, 10)} r={16} colors={[colour, `${colour}00`]} />
      </Circle>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  orb: { width: 28, height: 28 },
});
