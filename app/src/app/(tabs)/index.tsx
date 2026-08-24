import { View } from "react-native";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DayBar } from "@/components/DayBar";
import { Row } from "@/components/Row";
import { Text } from "@/components/Text";
import { Screen } from "@/components/Screen";
import { space } from "@/theme/layout";

/**
 * Today.
 *
 * Mocked numbers. The shape is real: Day Bar, calorie target and remaining,
 * today's scheduled workout behind one primary action, last night's sleep, and
 * steps so far. Wiring is the Fuel and sync steps.
 */
const MOCK = {
  caloriesIn: 1840,
  caloriesOut: 2510,
  target: 2100,
  provisional: true,
  workout: "Upper A",
  sleepMinutes: 431,
  steps: 8214,
};

export default function TodayScreen() {
  const remaining = MOCK.target - MOCK.caloriesIn;
  const sleepHours = Math.floor(MOCK.sleepMinutes / 60);
  const sleepMins = MOCK.sleepMinutes % 60;

  return (
    <Screen scroll gap={space(4)}>
      <View style={{ gap: space(0.5), paddingTop: space(2) }}>
        <Text variant="label" color="muted">
          Today
        </Text>
        <Text variant="metricXL">{remaining}</Text>
        <Text variant="bodySmall" color="muted">
          {remaining >= 0 ? "remaining" : "over target"}
        </Text>
      </View>

      <DayBar
        caloriesIn={MOCK.caloriesIn}
        caloriesOut={MOCK.caloriesOut}
        target={MOCK.target}
        provisional={MOCK.provisional}
      />

      <Card>
        <Text variant="label" color="muted">
          Scheduled
        </Text>
        <Text variant="screenHeading">{MOCK.workout}</Text>
        <Button label="Start session" onPress={() => {}} />
      </Card>

      <Card align="stretch" gap={0}>
        <Row layout="between" divider>
          <Text variant="bodySmall" color="muted" align="left">
            Last night
          </Text>
          <Text variant="mono">
            {sleepHours}h {String(sleepMins).padStart(2, "0")}m
          </Text>
        </Row>
        <Row layout="between">
          <Text variant="bodySmall" color="muted" align="left">
            Steps
          </Text>
          <Text variant="mono">{MOCK.steps.toLocaleString()}</Text>
        </Row>
      </Card>
    </Screen>
  );
}
