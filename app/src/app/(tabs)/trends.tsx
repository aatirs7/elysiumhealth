import { router } from "expo-router";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { space } from "@/theme/layout";

export default function TrendsScreen() {
  return (
    <Screen gap={space(3)}>
      <Text variant="screenHeading">Trends</Text>
      <Text variant="bodySmall" color="muted">
        Not built yet. Weight, sleep, steps, resting heart rate and adherence
        land here once the band is connected.
      </Text>

      <Card>
        <Text variant="label" color="muted">
          Security
        </Text>
        <Button label="Lock" variant="quiet" onPress={() => router.replace("/lock")} />
      </Card>
    </Screen>
  );
}
