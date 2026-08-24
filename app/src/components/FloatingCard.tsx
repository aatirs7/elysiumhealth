import { StyleSheet, View, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/**
 * A pod floating above the shader.
 *
 * TWO VIEWS, NOT ONE, and that is the whole reason this is a component rather
 * than a style object: iOS will not render a shadow on a view that also carries
 * `overflow: hidden`. The outer view owns the shadow, the inner one clips. Every
 * version of this written inline gets it wrong once.
 *
 * BLUR IS OFF BY DEFAULT. A `UIVisualEffectView` has to re-sample whatever is
 * behind it, and what is behind it here is a fullscreen fragment shader
 * repainting every frame. That is the single most likely way this design costs
 * its frame rate. Cards get an alpha fill and a lit top edge instead, which
 * reads as glass without asking the GPU to prove it. At most one blurred
 * surface per screen, and it has to earn it.
 */
export function FloatingCard({
  children,
  blur = false,
  opaque = false,
  padding = space.xl,
  style,
}: {
  children?: React.ReactNode;
  blur?: boolean;
  /** For a card carrying small body text, where translucency costs legibility. */
  opaque?: boolean;
  padding?: number;
  style?: ViewStyle;
}) {
  const { t } = useTheme();

  return (
    <View
      style={[
        {
          borderRadius: radius.xl,
          shadowColor: t.card.shadowColor,
          shadowOpacity: t.card.shadowOpacity,
          shadowRadius: t.card.shadowRadius,
          shadowOffset: { width: 0, height: t.card.shadowOffsetY },
        },
        style,
      ]}
    >
      <View
        style={{
          borderRadius: radius.xl,
          overflow: "hidden",
          backgroundColor: opaque ? t.card.fillSolid : t.card.fill,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.card.border,
          padding,
        }}
      >
        {blur ? (
          <BlurView
            tint={t.card.blurTint}
            intensity={t.card.blurIntensity}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {/*
          One lit pixel along the top edge, lifted from the web app's tile
          recipe for the same stated reason: on a dark ground this is most of
          what separates a raised object from an outlined box.
        */}
        <View
          pointerEvents="none"
          style={[styles.edge, { backgroundColor: t.card.edge }]}
        />

        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
});
