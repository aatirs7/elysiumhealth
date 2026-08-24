import { Tabs } from "expo-router";
import { textStyles } from "@/theme/typography";
import { theme } from "@/theme/tokens";

/**
 * Four tabs. Profile and settings live behind a header avatar, not a fifth tab.
 *
 * Labels are text only. The spec's palette has no decorative colour, so an icon
 * set would have to carry meaning through shape alone anyway, and at that point
 * the word is clearer.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.ink,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: textStyles.label,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.line,
        },
        tabBarIconStyle: { display: "none" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="train" options={{ title: "Train" }} />
      <Tabs.Screen name="fuel" options={{ title: "Fuel" }} />
      <Tabs.Screen name="trends" options={{ title: "Trends" }} />
    </Tabs>
  );
}
