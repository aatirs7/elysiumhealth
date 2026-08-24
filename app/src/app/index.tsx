import { useAuth } from "@clerk/expo";
import { Redirect } from "expo-router";
import { View , ActivityIndicator } from "react-native";
import { theme } from "@/theme/tokens";

/**
 * Boot gate.
 *
 * Clerk rehydrates its session from the token cache asynchronously, so this
 * waits rather than redirecting on a not yet loaded state. Redirecting early
 * would bounce a signed in user to the sign in screen on every cold launch.
 */
export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg }}>
        <ActivityIndicator color={theme.colors.accent} />
      </View>
    );
  }

  return <Redirect href={isSignedIn ? "/(tabs)" : "/sign-in"} />;
}
