import { Pressable, type PressableProps, View } from "react-native";
import { haptics } from "@/lib/haptics";
import { RADIUS, space, TAP_TARGET } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";
import { Text } from "./Text";

/**
 * Three variants and no more.
 *
 * The disabled state is a surface fill with a muted label, never an opacity
 * fade. A faded button reads as a rendering glitch, and it drops contrast below
 * the floor the palette tests hold everything else to.
 *
 * Haptics fire here rather than at the call site so no button can forget.
 */
export type ButtonProps = Omit<PressableProps, "style" | "children"> & {
  label: string;
  variant?: "primary" | "quiet" | "destructive";
  disabled?: boolean;
};

const useStyles = makeStyles((t) => ({
  base: {
    minHeight: TAP_TARGET,
    paddingVertical: space(1.5),
    paddingHorizontal: space(3),
    borderRadius: RADIUS.lg,
    // Center, always. Buttons are never left aligned in this app.
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: t.colors.accent },
  quiet: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.line },
  destructive: { backgroundColor: t.colors.ember },
  disabled: { backgroundColor: t.colors.line },
  pressed: { opacity: 0.92 },
}));

export function Button({ label, variant = "primary", disabled = false, onPress, ...rest }: ButtonProps) {
  const styles = useStyles();

  // bg and surface are light, so a label on them must be ink, not surface.
  const labelColor = disabled ? "muted" : variant === "quiet" ? "ink" : "surface";

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={(event) => {
        haptics.select();
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text variant="button" color={labelColor}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Kept so a screen cannot reach for a raw View to build a button body. */
export const ButtonRow = View;
