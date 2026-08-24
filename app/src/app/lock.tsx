import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Background } from "@/background/Background";
import { Type } from "@/components/Type";
import { haptics } from "@/lib/haptics";
import { canUseBiometrics, hasPin, pinLength, setPin, tryBiometrics, verifyPin } from "@/lib/pin";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/**
 * The lock screen. First launch sets a PIN, later launches check it.
 *
 * A custom keypad rather than the system keyboard: it is four taps either way,
 * and this avoids the keyboard shoving the layout around on a screen whose
 * whole job is to be still.
 *
 * No Screen wrapper here. Screen carries a header with a back chevron and a
 * theme toggle, and neither belongs on a lock screen.
 */

const PIN_LENGTH = 4;

type Mode = "loading" | "set" | "confirm" | "enter";

export default function LockScreen() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<Mode>("loading");
  const [entry, setEntry] = useState("");
  const [first, setFirst] = useState("");
  const [length, setLength] = useState(PIN_LENGTH);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const exists = await hasPin();
      setLength(exists ? await pinLength() : PIN_LENGTH);
      setMode(exists ? "enter" : "set");

      // Offer Face ID straight away on an existing PIN, so the common case is
      // a glance rather than four taps. Declining just leaves the keypad up.
      if (exists && (await canUseBiometrics()) && (await tryBiometrics())) {
        router.replace("/(tabs)");
      }
    })();
  }, []);

  async function commit(value: string) {
    if (mode === "set") {
      setFirst(value);
      setEntry("");
      setMode("confirm");
      return;
    }

    if (mode === "confirm") {
      if (value !== first) {
        setError("Those did not match");
        setEntry("");
        setFirst("");
        setMode("set");
        return;
      }
      await setPin(value);
      haptics.dayClose();
      router.replace("/(tabs)");
      return;
    }

    if (await verifyPin(value)) {
      router.replace("/(tabs)");
      return;
    }

    setError("Wrong PIN");
    setEntry("");
  }

  function press(digit: string) {
    if (entry.length >= length) return;
    haptics.select();
    setError(null);
    const next = entry + digit;
    setEntry(next);
    if (next.length === length) {
      // Let the final dot paint before the screen changes underneath it.
      setTimeout(() => commit(next), 120);
    }
  }

  function backspace() {
    haptics.select();
    setError(null);
    setEntry((e) => e.slice(0, -1));
  }

  const prompt = mode === "set" ? "Choose a PIN" : mode === "confirm" ? "Enter it again" : "Enter your PIN";

  return (
    <Background>
      <View style={[styles.root, { paddingTop: insets.top + space.xxl * 2 }]}>
        <View style={styles.head}>
          <Type variant="display">Elysium</Type>
          <Type variant="caption" tone="text2">
            {mode === "loading" ? " " : prompt}
          </Type>
        </View>

        <View style={styles.dots}>
          {Array.from({ length }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { borderColor: error ? t.ember : t.muted },
                i < entry.length && { backgroundColor: t.accent, borderColor: t.accent },
              ]}
            />
          ))}
        </View>

        <Type variant="caption" tone="muted" style={styles.error}>
          {error ?? " "}
        </Type>

        <View style={styles.pad}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <Key key={d} label={d} onPress={() => press(d)} />
          ))}
          <View style={styles.keySpacer} />
          <Key label="0" onPress={() => press("0")} />
          <Key label="del" onPress={backspace} muted />
        </View>

        {mode === "enter" ? (
          <Pressable
            onPress={async () => {
              if (await tryBiometrics()) router.replace("/(tabs)");
            }}
            hitSlop={12}
          >
            <Type variant="label" tone="text2">
              Use Face ID
            </Type>
          </Pressable>
        ) : null}
      </View>
    </Background>
  );
}

function Key({ label, onPress, muted = false }: { label: string; onPress: () => void; muted?: boolean }) {
  const { t } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.key,
        { backgroundColor: pressed ? t.accentDim : t.card.fill, borderColor: t.card.border },
      ]}
    >
      <Type variant={muted ? "label" : "title"} tone={muted ? "muted" : "text"}>
        {label}
      </Type>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", paddingHorizontal: space.gutter, gap: space.lg },
  head: { alignItems: "center", gap: space.xs },
  dots: { flexDirection: "row", gap: space.lg, paddingTop: space.xl },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  error: { minHeight: 18 },
  pad: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.md, maxWidth: 288 },
  key: {
    width: 84,
    height: 62,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  keySpacer: { width: 84, height: 62 },
});
