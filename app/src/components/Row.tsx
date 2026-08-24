import type { ReactNode } from "react";
import { Pressable, View, type ViewStyle } from "react-native";
import { haptics } from "@/lib/haptics";
import { HAIRLINE, space, TAP_TARGET } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/**
 * A stacked row. The list primitive for the whole app, since there are no
 * tables.
 *
 * Rows are the one place `space-between` is allowed, because a row with a
 * label on one side and a value on the other is a row, not a table: it has no
 * column headers, no grid rules, and no alignment shared with the row above.
 * Anything that wants real columns is the thing this primitive exists to
 * prevent.
 */
export type RowProps = {
  children: ReactNode;
  onPress?: () => void;
  /** Hairline under the row. Off for the last row in a group. */
  divider?: boolean;
  layout?: "center" | "between";
  style?: ViewStyle;
};

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: TAP_TARGET,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space(1.5),
    gap: space(1.5),
  },
  divider: {
    borderBottomWidth: HAIRLINE,
    borderBottomColor: t.colors.line,
  },
  pressed: { backgroundColor: t.colors.bg },
}));

export function Row({ children, onPress, divider = false, layout = "center", style }: RowProps) {
  const styles = useStyles();
  const justify: ViewStyle = { justifyContent: layout === "between" ? "space-between" : "center" };

  if (!onPress) {
    return <View style={[styles.row, justify, divider && styles.divider, style]}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => [styles.row, justify, divider && styles.divider, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}
