import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/**
 * A surface. Contents are centered by default, per the spec's alignment rule.
 *
 * There is no table primitive in this app and there never will be. Anything
 * tabular is a stack of rows.
 */
export type CardProps = {
  children: ReactNode;
  /** Opt out of centering, for a stack of mono set rows that align on digits. */
  align?: "center" | "stretch";
  gap?: number;
  style?: ViewStyle;
};

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: t.colors.line,
    paddingVertical: space(2.5),
    paddingHorizontal: space(2.5),
  },
}));

export function Card({ children, align = "center", gap = space(1.5), style }: CardProps) {
  const styles = useStyles();
  return <View style={[styles.card, { alignItems: align, gap }, style]}>{children}</View>;
}
