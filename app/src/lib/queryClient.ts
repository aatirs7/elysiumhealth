import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import { AppState, type AppStateStatus } from "react-native";
import { ApiError } from "./api";

/**
 * The query client.
 *
 * Mutations never retry, matching the transport: re-sending a write that may
 * already have landed is worse than surfacing the failure. Queries retry once,
 * and only for the errors that are actually transient.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      gcTime: 24 * 60 * 60_000,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && !error.isRetryable) return false;
        return failureCount < 1;
      },
    },
    mutations: { retry: 0 },
  },
});

/**
 * React Query assumes a browser, where focus means window focus. On a phone
 * the equivalent is the app returning to the foreground, and connectivity has
 * to come from NetInfo rather than navigator.onLine.
 *
 * Without both of these, a query fetched before the phone went in a pocket is
 * still considered fresh an hour later.
 */
export function wireQueryManagers() {
  // setEventListener returns void. The unsubscribe is the value the callback
  // itself returns, which onlineManager keeps and calls internally.
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    }),
  );

  const onAppStateChange = (status: AppStateStatus) => {
    focusManager.setFocused(status === "active");
  };
  const subscription = AppState.addEventListener("change", onAppStateChange);

  return () => subscription.remove();
}
