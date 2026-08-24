import { ClerkProvider } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
// Named exports, not default. Each weight is its own subpath so only the
// faces actually used get bundled.
import { IBMPlexMono_400Regular } from "@expo-google-fonts/ibm-plex-mono/400Regular";
import { IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono/500Medium";
import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif/400Regular";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { queryClient, wireQueryManagers } from "@/lib/queryClient";
import { useSettings } from "@/state/settingsStore";
import { TIMING } from "@/motion/useMotion";
import { theme } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => {});

// Kills the white flash behind modals and during rotation. The default native
// window background is white, which this app does not contain anywhere.
SystemUI.setBackgroundColorAsync(theme.colors.bg).catch(() => {});

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSerif_400Regular,
    Inter_400Regular,
    Inter_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  const hydrated = useSettings((s) => s.hydrated);
  const markHydrated = useSettings((s) => s.markHydrated);
  const [bailed, setBailed] = useState(false);

  useEffect(() => {
    // Settings persistence lands with the local store. Until then this resolves
    // immediately, but the gate stays so adding persistence is a one line change.
    markHydrated();
  }, [markHydrated]);

  useEffect(() => wireQueryManagers(), []);

  useEffect(() => {
    // A stuck hydration must never hold the splash forever. Four seconds, then
    // continue with defaults.
    const timer = setTimeout(() => setBailed(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  // A missing font degrades to the system face rather than blocking launch.
  const ready = (fontsLoaded || !!fontError) && (hydrated || bailed);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                animation: "fade",
                animationDuration: TIMING.base,
                contentStyle: { backgroundColor: theme.colors.bg },
              }}
            />
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </ClerkProvider>
  );
}
