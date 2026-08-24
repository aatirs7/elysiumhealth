import type { ReactNode } from "react";
import { ScrollView, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/**
 * Every screen goes through this. It owns the safe area, the horizontal
 * margin, and the background, so no screen implements its own page frame.
 */
export type ScreenProps = {
  children: ReactNode;
  /** Drop the horizontal margin, for full bleed rows and bars. */
  bleed?: boolean;
  /** Scrollable content. Off by default so fixed screens cannot bounce. */
  scroll?: boolean;
  /** Vertical gap between direct children. */
  gap?: number;
  style?: ViewStyle;
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.colors.bg,
  },
  content: {
    flexGrow: 1,
  },
}));

export function Screen({ children, bleed = false, scroll = false, gap = space(3), style }: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const inner: ViewStyle = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingHorizontal: bleed ? 0 : MARGIN,
    gap,
  };

  if (scroll) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, inner, style]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    );
  }

  return <View style={[styles.root, inner, style]}>{children}</View>;
}
