import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Background } from "@/background/Background";
import { space } from "@/theme/tokens";
import { useTheme } from "@/theme/ThemeProvider";
import { ThemeToggle } from "./ThemeToggle";
import { Type } from "./Type";

/**
 * The section screen shell: shader background, a small header (a quiet
 * uppercase title, the theme toggle on the right, a back chevron only when the
 * screen was pushed), and a scrolling body with the house gutter.
 *
 * The header title is deliberately NOT the bold moment. Each section's hero
 * lives in its body, per the spec's one-bold-moment rule, so the header stays
 * a whisper.
 */
export function Screen({
  title,
  back = false,
  children,
}: {
  title: string;
  /** True only for pushed screens (Calendar). Tab screens have no back. */
  back?: boolean;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTheme();

  return (
    <Background>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
          {back ? (
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={styles.side}
              accessibilityLabel="Back"
            >
              <View style={[styles.chevron, { borderColor: t.text2 }]} />
            </Pressable>
          ) : (
            <View style={styles.side} />
          )}
          <Type variant="label" tone="text2">
            {title}
          </Type>
          <View style={[styles.side, styles.right]}>
            <ThemeToggle />
          </View>
        </View>

        <ScrollView
          style={styles.fill}
          contentContainerStyle={{
            paddingHorizontal: space.gutter,
            paddingBottom: space.xxl * 2,
            gap: space.lg,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Background>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
  },
  side: { width: 40, height: 34, justifyContent: "center" },
  right: { alignItems: "flex-end" },
  /* A drawn chevron, same argument as the mic glyph: one shape does not
     justify an icon package, and this one themes itself for free. */
  chevron: {
    width: 11,
    height: 11,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: "45deg" }],
    marginLeft: 4,
  },
});
