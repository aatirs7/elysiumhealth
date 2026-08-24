import { useEffect } from "react";
import { View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { SPRING, TIMING, useMotion } from "@/motion/useMotion";
import { DAY_BAR, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { Text } from "./Text";

/**
 * The Day Bar.
 *
 * One horizontal bar for the whole day, segmented into calories in, calories
 * out, and net. It fills left to right through the day and settles with a
 * spring when the day closes. It is the only animated element on Today.
 *
 * Provisional days matter as much as the animation. Calories in are known from
 * the food log, but calories out depend on the band having synced, and the
 * band syncs irregularly. When the out figure has not landed, its segment is
 * drawn as a hairline outline rather than a fill, so an unsynced day never
 * reads as a day where nothing was burned.
 *
 * That outline is also what carries the state without relying on colour, which
 * matters because accent and ember are indistinguishable in greyscale. See the
 * note in the palette tests.
 */
export type DayBarProps = {
  /** Calories consumed so far. */
  caloriesIn: number;
  /** Calories burned, from the band. */
  caloriesOut: number;
  /** The day's calorie target. Sets the scale of the bar. */
  target: number;
  /** True when the band has not synced this day yet. */
  provisional?: boolean;
  /** True once the day has locked. Triggers the settle. */
  closed?: boolean;
  style?: ViewStyle;
};

const useStyles = makeStyles((t) => ({
  wrap: { gap: space(1) },
  track: {
    height: DAY_BAR.height,
    borderRadius: DAY_BAR.radius,
    backgroundColor: t.colors.line,
    flexDirection: "row",
    overflow: "hidden",
    gap: DAY_BAR.segmentGap,
  },
  segment: { height: "100%", borderRadius: DAY_BAR.radius },
  legend: { flexDirection: "row", justifyContent: "center", gap: space(2) },
  legendItem: { flexDirection: "row", alignItems: "center", gap: space(0.75) },
  swatch: { width: 8, height: 8, borderRadius: 2 },
}));

function useWidth(fraction: number, animate: boolean, settle: boolean) {
  const motion = useMotion();
  const value = useSharedValue(0);

  useEffect(() => {
    const pct = Math.max(0, Math.min(1, fraction)) * 100;
    if (!animate || motion.reduced) {
      value.value = pct;
      return;
    }
    const spring = motion.spring(SPRING.daySettle);
    value.value = settle && spring ? withSpring(pct, spring) : withTiming(pct, { duration: TIMING.dayBarFill });
  }, [fraction, animate, settle, motion, value]);

  return useAnimatedStyle(() => ({ width: `${value.value}%` }));
}

export function DayBar({
  caloriesIn,
  caloriesOut,
  target,
  provisional = false,
  closed = false,
  style,
}: DayBarProps) {
  const styles = useStyles();
  const theme = useTheme();

  // The bar is scaled to whichever is largest, so an overrun still fits and is
  // visibly an overrun rather than a bar that silently pins at full.
  const scale = Math.max(target, caloriesIn, caloriesOut, 1);
  const net = caloriesIn - caloriesOut;
  const overTarget = net > target;

  const inStyle = useWidth(caloriesIn / scale, true, closed);
  const outStyle = useWidth(caloriesOut / scale, true, closed);
  const netStyle = useWidth(Math.abs(net) / scale, true, closed);

  const outSegment: ViewStyle = provisional
    ? {
        backgroundColor: "transparent",
        borderWidth: DAY_BAR.provisionalStroke,
        borderColor: theme.colors.muted,
      }
    : { backgroundColor: theme.colors.muted };

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.track}>
        <Animated.View style={[styles.segment, { backgroundColor: theme.colors.accent }, inStyle]} />
        <Animated.View style={[styles.segment, outSegment, outStyle]} />
        <Animated.View
          style={[styles.segment, { backgroundColor: overTarget ? theme.colors.ember : theme.colors.ink }, netStyle]}
        />
      </View>

      <View style={styles.legend}>
        <Legend token="accent" label="in" value={caloriesIn} />
        <Legend token="muted" label={provisional ? "out, pending" : "out"} value={caloriesOut} outline={provisional} />
        <Legend token={overTarget ? "ember" : "ink"} label="net" value={net} />
      </View>
    </View>
  );
}

function Legend({
  token,
  label,
  value,
  outline = false,
}: {
  token: "accent" | "muted" | "ink" | "ember";
  label: string;
  value: number;
  outline?: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();

  return (
    <View style={styles.legendItem}>
      <View
        style={[
          styles.swatch,
          outline
            ? { borderWidth: DAY_BAR.provisionalStroke, borderColor: theme.colors[token] }
            : { backgroundColor: theme.colors[token] },
        ]}
      />
      <Text variant="monoSmall" color="muted">
        {label} {Math.round(value)}
      </Text>
    </View>
  );
}
