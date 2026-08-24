import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";
import { theme, type Theme } from "./tokens";

export function useTheme(): Theme {
  return theme;
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * StyleSheet.create cannot take dynamic values, so theme dependent styles are
 * built through this factory instead of inline.
 *
 * The generic mirrors StyleSheet.create's own constraint. Using a looser
 * `Record<string, object>` widens `flexDirection: "row"` to `string` and every
 * consumer then fails to assign. Keeping the constraint here is what lets call
 * sites write plain object literals.
 *
 * With one palette the sheet is built once at module load and the returned
 * hook just hands it back. Cobalt caches per theme because it has three. Keep
 * the same call shape so adding a second palette later is a change to this
 * file only, not to every component.
 */
export function makeStyles<T extends NamedStyles<T> | NamedStyles<Record<string, unknown>>>(fn: (t: Theme) => T) {
  const styles = StyleSheet.create(fn(theme));
  return function useStyles(): T {
    return styles;
  };
}
