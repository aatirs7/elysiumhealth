import { useMemo } from "react";
import { StyleSheet, View, type DimensionValue } from "react-native";
import { FloatingCard } from "@/components/FloatingCard";
import { Screen } from "@/components/Screen";
import { Type } from "@/components/Type";
import { sessionFor } from "@/lib/train/routine";
import { useRoutineVersion } from "@/lib/train/routineStore";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

/**
 * Today.
 *
 * The hero is the calorie number, the one bold moment on the screen. The Day
 * Bar sits directly under it, then today's session, then the passive numbers
 * the band supplies.
 *
 * Calories and biometrics are mocked. The session is real, resolved from the
 * weekly routine.
 */
const MOCK = {
  caloriesIn: 1840,
  caloriesOut: 2510,
  target: 2100,
  provisional: true,
  sleepMinutes: 431,
  steps: 8214,
};

export default function TodayScreen() {
  const { t } = useTheme();
  const routineVersion = useRoutineVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const session = useMemo(() => sessionFor(new Date()), [routineVersion]);

  const remaining = MOCK.target - MOCK.caloriesIn;
  const over = remaining < 0;
  const sleepHours = Math.floor(MOCK.sleepMinutes / 60);
  const sleepMins = MOCK.sleepMinutes % 60;

  return (
    <Screen title="Today">
      <View style={styles.hero}>
        <Type variant="display" tone={over ? "accent" : "text"}>
          {Math.abs(remaining)}
        </Type>
        <Type variant="caption" tone="text2">
          {over ? "calories over target" : "calories remaining"}
        </Type>
      </View>

      <FloatingCard>
        <View style={{ gap: space.md }}>
          <DayBar
            caloriesIn={MOCK.caloriesIn}
            caloriesOut={MOCK.caloriesOut}
            target={MOCK.target}
            provisional={MOCK.provisional}
          />
          <View style={styles.legend}>
            <Legend label="in" value={MOCK.caloriesIn} color={t.accent} />
            <Legend
              label={MOCK.provisional ? "out, pending" : "out"}
              value={MOCK.caloriesOut}
              color={t.muted}
              outline={MOCK.provisional}
            />
            <Legend label="net" value={MOCK.caloriesIn - MOCK.caloriesOut} color={t.text} />
          </View>
        </View>
      </FloatingCard>

      <FloatingCard opaque>
        <View style={{ gap: 2 }}>
          <Type variant="label" tone="text2">
            Scheduled
          </Type>
          <Type variant="title">{session.rest ? "Rest" : session.title}</Type>
          <Type variant="caption" tone="muted">
            {session.focus}
          </Type>
        </View>
      </FloatingCard>

      <FloatingCard opaque>
        <View>
          <Stat label="Last night" value={`${sleepHours}h ${String(sleepMins).padStart(2, "0")}m`} />
          <View style={[styles.rule, { backgroundColor: t.line }]} />
          <Stat label="Steps" value={MOCK.steps.toLocaleString()} />
        </View>
      </FloatingCard>
    </Screen>
  );
}

/**
 * The Day Bar.
 *
 * One horizontal bar segmented into calories in, calories out and net. When
 * the band has not synced, the out segment is drawn as an outline rather than
 * a fill, so an unsynced day never reads as a day where nothing was burned.
 * That outline is also what carries the state without relying on colour.
 */
function DayBar({
  caloriesIn,
  caloriesOut,
  target,
  provisional,
}: {
  caloriesIn: number;
  caloriesOut: number;
  target: number;
  provisional: boolean;
}) {
  const { t } = useTheme();

  // Scaled to whichever is largest, so an overrun still fits and reads as an
  // overrun rather than a bar that silently pins at full.
  const scale = Math.max(target, caloriesIn, caloriesOut, 1);
  const net = caloriesIn - caloriesOut;
  const pct = (value: number): DimensionValue =>
    `${Math.max(0, Math.min(1, value / scale)) * 100}%` as DimensionValue;

  return (
    <View style={[styles.track, { backgroundColor: t.line }]}>
      <View style={[styles.seg, { width: pct(caloriesIn), backgroundColor: t.accent }]} />
      <View
        style={[
          styles.seg,
          { width: pct(caloriesOut) },
          provisional
            ? { borderWidth: 1.5, borderColor: t.muted, backgroundColor: "transparent" }
            : { backgroundColor: t.muted },
        ]}
      />
      <View style={[styles.seg, { width: pct(Math.abs(net)), backgroundColor: net > target ? t.ember : t.text }]} />
    </View>
  );
}

function Legend({
  label,
  value,
  color,
  outline = false,
}: {
  label: string;
  value: number;
  color: string;
  outline?: boolean;
}) {
  return (
    <View style={styles.legendItem}>
      <View
        style={[
          styles.swatch,
          outline ? { borderWidth: 1.5, borderColor: color } : { backgroundColor: color },
        ]}
      />
      <Type variant="monoSm" tone="muted">
        {label} {Math.round(value)}
      </Type>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statRow}>
      <Type variant="body" tone="text2">
        {label}
      </Type>
      <Type variant="mono">{value}</Type>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: space.xs, paddingTop: space.sm },
  track: { height: 14, borderRadius: 4, flexDirection: "row", overflow: "hidden", gap: 2 },
  seg: { height: "100%", borderRadius: 4 },
  legend: { flexDirection: "row", justifyContent: "center", gap: space.lg },
  legendItem: { flexDirection: "row", alignItems: "center", gap: space.xs },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  statRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: space.md },
  rule: { height: StyleSheet.hairlineWidth },
});
