import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { type } from "@/theme/tokens";

/**
 * Every piece of text in the app goes through here, so a size, a tracking value
 * or a colour cannot be invented at a call site.
 *
 * `display` is the one bold moment per screen. The spec is explicit that there
 * is exactly one, given real size, and that it is the anchor rather than a
 * large label. If a screen has two, one of them is wrong.
 */

type Variant = keyof typeof type;
type Tone = "text" | "text2" | "muted" | "accent";

export function Type({
  variant = "body",
  tone = "text",
  style,
  ...rest
}: TextProps & { variant?: Variant; tone?: Tone }) {
  const { t } = useTheme();
  const scale = type[variant];

  const font: TextStyle =
    "family" in scale ? { fontFamily: scale.family } : { fontWeight: "400" };

  return (
    <RNText
      {...rest}
      style={[
        font,
        {
          fontSize: scale.size,
          lineHeight: scale.lineHeight,
          letterSpacing: scale.letterSpacing,
          color: t[tone],
        },
        variant === "label" && { textTransform: "uppercase" },
        style,
      ]}
    />
  );
}
