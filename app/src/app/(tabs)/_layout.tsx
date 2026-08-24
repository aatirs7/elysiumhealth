import { Tabs } from "expo-router";
import { useTheme } from "@/theme/ThemeProvider";
import { type } from "@/theme/tokens";

/**
 * Four tabs. Profile and settings live behind the header, not a fifth tab.
 *
 * The bar is transparent so the shader runs behind it. Labels are text only:
 * the palette carries no decorative colour, so an icon set would have to work
 * through shape alone, and at that point the word is clearer.
 */
export default function TabsLayout() {
  const { t } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        tabBarLabelStyle: {
          fontSize: type.label.size,
          letterSpacing: type.label.letterSpacing,
          textTransform: "uppercase",
        },
        tabBarStyle: {
          position: "absolute",
          backgroundColor: t.card.fillSolid,
          borderTopColor: t.line,
        },
        tabBarIconStyle: { display: "none" },
        sceneStyle: { backgroundColor: "transparent" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="train" options={{ title: "Train" }} />
      <Tabs.Screen name="fuel" options={{ title: "Fuel" }} />
      <Tabs.Screen name="trends" options={{ title: "Trends" }} />
    </Tabs>
  );
}
