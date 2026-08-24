import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { hasPin, pinLength, setPin, verifyPin } from "@/lib/pin";
import { RADIUS, space, TAP_TARGET } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/**
 * The lock screen. First launch sets a PIN, later launches check it.
 *
 * A custom keypad rather than the system keyboard: it is four taps either way,
 * and this avoids the keyboard shoving the layout around on a screen whose
 * whole job is to be still.
 */

const PIN_LENGTH = 4;

type Mode = "loading" | "set" | "confirm" | "enter";

const useStyles = makeStyles((t) => ({
  dots: { flexDirection: "row", justifyContent: "center", gap: space(2), paddingVertical: space(3) },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: t.colors.muted },
  dotFilled: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  dotError: { borderColor: t.colors.ember },
  pad: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(2), maxWidth: 300 },
  key: {
    width: 76,
    height: TAP_TARGET + 20,
    borderRadius: RADIUS.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  keyPressed: { backgroundColor: t.colors.bg },
  blank: { backgroundColor: "transparent", borderColor: "transparent" },
}));

export default function LockScreen() {
  const styles = useStyles();
  const theme = useTheme();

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

  const prompt =
    mode === "set" ? "Choose a PIN" : mode === "confirm" ? "Enter it again" : "Enter your PIN";

  return (
    <Screen gap={space(2)}>
      <View style={{ gap: space(1), paddingTop: space(8) }}>
        <Text variant="metric">ElysiumHealth</Text>
        <Text variant="bodySmall" color="muted">
          {mode === "loading" ? " " : prompt}
        </Text>
      </View>

      <View style={styles.dots}>
        {Array.from({ length }).map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i < entry.length && styles.dotFilled, error != null && styles.dotError]}
          />
        ))}
      </View>

      {error ? (
        <Text variant="bodySmall" color="ember">
          {error}
        </Text>
      ) : null}

      <View style={{ alignItems: "center" }}>
        <View style={styles.pad}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <Key key={d} label={d} onPress={() => press(d)} />
          ))}
          <View style={[styles.key, styles.blank]} />
          <Key label="0" onPress={() => press("0")} />
          <Key label="del" onPress={backspace} muted />
        </View>
      </View>

      <Text variant="monoSmall" color="muted">
        {theme.colors.bg ? "" : ""}
      </Text>
    </Screen>
  );
}

function Key({ label, onPress, muted = false }: { label: string; onPress: () => void; muted?: boolean }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
    >
      <Text variant={muted ? "label" : "metric"} color={muted ? "muted" : "ink"}>
        {label}
      </Text>
    </Pressable>
  );
}
