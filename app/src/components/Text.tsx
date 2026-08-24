import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import type { ColorToken } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { MAX_SCALE, textStyles, type TextVariant } from "@/theme/typography";

/**
 * The only place allowed to reach react-native's Text. Importing that
 * primitive anywhere else is blocked by lint, so every string in the app picks
 * up the type scale and the palette.
 *
 * `color` takes a token name, never a hex, which is what keeps the contrast
 * tests meaningful. They only ever see the tokens.
 */
export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: ColorToken;
  /** Center is the default per the spec. Opt out explicitly. */
  align?: "center" | "left" | "right";
};

export function Text({ variant = "body", color = "ink", align = "center", style, ...rest }: TextProps) {
  const theme = useTheme();

  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      style={[textStyles[variant], { color: theme.colors[color], textAlign: align }, style]}
    />
  );
}
