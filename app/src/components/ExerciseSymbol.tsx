import { Platform, View } from "react-native";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/tokens";

/**
 * The exercise visual. On iOS it is an SF Symbol, Apple's own iconography,
 * which is native, crisp at any size, animatable, and costs zero bundled
 * assets, which is why it is the right answer to "a picture of the exercise"
 * rather than shipping licensed GIFs.
 *
 * SymbolView needs the native module. It is autolinked (expo-symbols ships with
 * expo-router), so it is present in the app, but the WEB PREVIEW has no native
 * symbol renderer, so there it falls back to a soft tinted disc. Web is a
 * preview surface only, so the fallback never reaches a user.
 *
 * `animate` gives the symbol a slow pulse, which is the "nice animation" the
 * feature asked for, on the active step only so a screen of them does not
 * jitter.
 */
export function ExerciseSymbol({
  name,
  size = 88,
  animate = false,
}: {
  name: SFSymbol;
  size?: number;
  animate?: boolean;
}) {
  const { t } = useTheme();

  if (Platform.OS !== "ios") {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius.lg,
          backgroundColor: t.accentDim,
          borderWidth: 1,
          borderColor: t.card.border,
        }}
      />
    );
  }

  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={t.accent}
      weight="semibold"
      resizeMode="scaleAspectFit"
      animationSpec={
        animate
          ? { effect: { type: "pulse" }, repeating: true }
          : undefined
      }
    />
  );
}
