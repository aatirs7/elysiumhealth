import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Field } from "@/components/controls";
import { FloatingCard } from "@/components/FloatingCard";
import { Screen } from "@/components/Screen";
import { Type } from "@/components/Type";
import { MOVEMENT_PATTERNS } from "@/lib/train/constants";
import { humanise, useExercises, type Exercise } from "@/lib/train/exercises";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/**
 * The movement library.
 *
 * Filtering happens on the client. The whole library is one cached fetch, so
 * round tripping for every keystroke would add latency to something that is
 * already in memory.
 */
export default function ExerciseLibraryScreen() {
  const { t } = useTheme();
  const [query, setQuery] = useState("");
  const [pattern, setPattern] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useExercises();

  const results = useMemo(() => {
    const all = data?.exercises ?? [];
    const q = query.trim().toLowerCase();
    return all.filter((x) => {
      if (pattern && x.movementPattern !== pattern) return false;
      if (!q) return true;
      return (
        x.name.toLowerCase().includes(q) ||
        x.primaryMuscle.includes(q) ||
        x.secondaryMuscles.some((m) => m.includes(q)) ||
        x.equipment.includes(q)
      );
    });
  }, [data, query, pattern]);

  return (
    <Screen title="Movements" back>
      <Field value={query} onChangeText={setQuery} placeholder="Search" autoCorrect={false} autoCapitalize="none" />

      <View style={styles.chipRow}>
        {MOVEMENT_PATTERNS.map((p) => {
          const active = pattern === p;
          return (
            <Pressable
              key={p}
              onPress={() => setPattern(active ? null : p)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? t.accent : t.card.fill,
                  borderColor: active ? t.accent : t.card.border,
                },
              ]}
            >
              <Type variant="label" style={{ color: active ? t.accentInk : t.muted }}>
                {p}
              </Type>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={t.accent} />
        </View>
      ) : error ? (
        <FloatingCard opaque>
          <View style={{ gap: space.sm }}>
            <Type variant="body" tone="accent">
              {error.message}
            </Type>
            <Pressable onPress={() => refetch()}>
              <Type variant="caption" tone="muted">
                Tap to retry
              </Type>
            </Pressable>
          </View>
        </FloatingCard>
      ) : (
        <>
          <Type variant="label" tone="text2">
            {results.length} of {data?.count ?? 0}
          </Type>
          {results.slice(0, 60).map((x) => (
            <ExerciseRow key={x.id} exercise={x} />
          ))}
          {results.length > 60 ? (
            <Type variant="caption" tone="muted">
              Showing the first 60. Narrow the search to see the rest.
            </Type>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function ExerciseRow({ exercise }: { exercise: Exercise }) {
  return (
    <FloatingCard opaque padding={space.lg}>
      <View style={{ gap: 2 }}>
        <Type variant="body">{exercise.name}</Type>
        <Type variant="monoSm" tone="muted">
          {humanise(exercise.primaryMuscle)} · {exercise.equipment}
          {exercise.isUnilateral ? " · unilateral" : ""}
        </Type>
      </View>
    </FloatingCard>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  centre: { alignItems: "center", justifyContent: "center", paddingVertical: space.xxl * 2 },
});
