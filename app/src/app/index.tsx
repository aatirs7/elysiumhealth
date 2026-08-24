import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { hasPin } from "@/lib/pin";
import { theme } from "@/theme/tokens";

/**
 * Boot gate.
 *
 * The keychain read is fast but not synchronous, so this waits rather than
 * guessing. Guessing wrong would flash the wrong screen on every cold launch.
 */
export default function Index() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    hasPin().then(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg }}>
        <ActivityIndicator color={theme.colors.accent} />
      </View>
    );
  }

  // The lock screen decides for itself whether to set or check a PIN.
  return <Redirect href="/lock" />;
}
