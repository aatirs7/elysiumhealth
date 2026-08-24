import { Pressable, StyleSheet, View } from "react-native";
import { haptics } from "@/lib/haptics";
import { useTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/tokens";

/**
 * Sun and moon, top right of every screen, one tap apart.
 *
 * Tapping sets an EXPLICIT choice for the opposite of whatever is showing.
 * The system-follows option still exists in the provider and will get a
 * Settings row later; the owner asked for a one-tap flip on every page, and a
 * three-state cycle on a glyph this small reads as a broken toggle.
 *
 * Drawn, like every glyph here. The moon is a disc with a bite taken by a
 * second disc of the card's own colour, which is the oldest trick in the book
 * and still the cheapest crescent there is.
 */
export function ThemeToggle() {
  const { t, setChoice } = useTheme();
  const dark = t.name === "dark";

  return (
    <Pressable
      hitSlop={10}
      accessibilityLabel={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={() => {
        haptics.select();
        setChoice(dark ? "light" : "dark");
      }}
      style={[
        styles.wrap,
        { backgroundColor: t.card.fill, borderColor: t.card.border },
      ]}
    >
      {dark ? (
        /* Showing dark: offer the sun. */
        <View style={styles.centre}>
          <View style={[styles.sunCore, { backgroundColor: t.text2 }]} />
          {[0, 45, 90, 135].map((deg) => (
            <View
              key={deg}
              style={[
                styles.rayAxis,
                { transform: [{ rotate: `${deg}deg` }] },
              ]}
            >
              <View style={[styles.ray, { backgroundColor: t.text2 }]} />
              <View style={[styles.ray, { backgroundColor: t.text2 }]} />
            </View>
          ))}
        </View>
      ) : (
        /* Showing light: offer the moon. */
        <View style={styles.centre}>
          <View style={[styles.moon, { backgroundColor: t.text2 }]} />
          <View style={[styles.moonBite, { backgroundColor: t.card.fillSolid }]} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  centre: { width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  sunCore: { width: 7, height: 7, borderRadius: 4 },
  rayAxis: {
    position: "absolute",
    width: 16,
    height: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ray: { width: 2.4, height: 1.6, borderRadius: 1 },
  moon: { width: 12, height: 12, borderRadius: 6 },
  moonBite: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    top: 0,
    right: 0,
  },
});
