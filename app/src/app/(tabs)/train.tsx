import { router } from "expo-router";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { space } from "@/theme/layout";

export default function TrainScreen() {
  return (
    <Screen gap={space(3)}>
      <Text variant="screenHeading">Train</Text>

      <Card>
        <Text variant="label" color="muted">
          Library
        </Text>
        <Text variant="bodySmall" color="muted">
          Every movement, searchable by name, muscle or equipment.
        </Text>
        <Button label="Browse movements" onPress={() => router.push("/train/exercises")} />
      </Card>

      <Card>
        <Text variant="label" color="muted">
          Templates
        </Text>
        <Text variant="bodySmall" color="muted">
          Not built yet.
        </Text>
      </Card>
    </Screen>
  );
}
