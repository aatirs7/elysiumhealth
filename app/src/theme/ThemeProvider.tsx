import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { dark, light, type Tokens } from "./tokens";

/**
 * Which theme is in force, and the owner's override of it.
 *
 * "system" is the default and the honest one: the phone already knows whether
 * it is night. The override exists because the spec asks for a toggle, and
 * because the gate for this phase requires flipping between the two in seconds
 * without leaving the screen.
 *
 * Persisted in SecureStore rather than AsyncStorage only because SecureStore is
 * already a dependency for the auth token and this avoids a second storage
 * library for one string. It is not a secret and it is not treated as one.
 */

export type ThemeChoice = "system" | "light" | "dark";

const KEY = "eh_theme_choice";

interface ThemeValue {
  t: Tokens;
  choice: ThemeChoice;
  setChoice: (next: ThemeChoice) => void;
  /** The resolved name, after "system" has been read. */
  resolved: "light" | "dark";
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>("system");

  /* Read once on mount. A stored value arriving a frame late is invisible
     because the first frame is the system theme, which is the right default
     anyway. */
  useEffect(() => {
    let live = true;
    getItemAsync(KEY)
      .then((stored) => {
        if (!live) return;
        if (stored === "light" || stored === "dark" || stored === "system") {
          setChoiceState(stored);
        }
      })
      .catch(() => {
        /* A storage failure means the system theme, which is a fine outcome. */
      });
    return () => {
      live = false;
    };
  }, []);

  const setChoice = useCallback((next: ThemeChoice) => {
    setChoiceState(next);
    void setItemAsync(KEY, next).catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const resolved: "light" | "dark" =
      choice === "system" ? (system === "dark" ? "dark" : "light") : choice;
    return { t: resolved === "dark" ? dark : light, choice, setChoice, resolved };
  }, [choice, setChoice, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme was called outside ThemeProvider.");
  return value;
}
