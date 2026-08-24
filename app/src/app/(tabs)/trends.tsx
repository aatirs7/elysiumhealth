import { router } from "expo-router";
import { View } from "react-native";
import { PillButton } from "@/components/controls";
import { FloatingCard } from "@/components/FloatingCard";
import { Screen } from "@/components/Screen";
import { Type } from "@/components/Type";
import { space } from "@/theme/tokens";

export default function TrendsScreen() {
  return (
    <Screen title="Trends">
      <FloatingCard>
        <Type variant="title">Not built yet</Type>
        <Type variant="caption" tone="muted">
          Weight, sleep, steps, resting heart rate and calorie adherence land
          here once the band is connected.
        </Type>
      </FloatingCard>

      <FloatingCard opaque>
        <View style={{ gap: space.md }}>
          <Type variant="label" tone="text2">
            Security
          </Type>
          <PillButton label="Lock" onPress={() => router.replace("/lock")} />
        </View>
      </FloatingCard>
    </Screen>
  );
}
