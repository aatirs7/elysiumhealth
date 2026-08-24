import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from "react-native";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { humanise, useExercises, type Exercise } from "@/lib/train/exercises";
import { MOVEMENT_PATTERNS } from "@/lib/train/constants";
import { RADIUS, space, TAP_TARGET } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { textStyles } from "@/theme/typography";

/**
 * The movement library.
 *
 * Filtering happens on the client. The whole library is one cached fetch, so
 * round tripping to the server for every keystroke would add latency to
 * something that is already in memory.
 */
const useStyles = makeStyles((t) => ({
  search: {
    ...textStyles.body,
    color: t.colors.ink,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.line,
    borderRadius: RADIUS.lg,
    paddingHorizontal: space(2),
    minHeight: TAP_TARGET,
    textAlign: "center",
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1) },
  chip: {
    paddingHorizontal: space(1.5),
    paddingVertical: space(0.75),
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  chipActive: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  centre: { alignItems: "center", justifyContent: "center", paddingVertical: space(6), gap: space(1) },
}));

export default function ExerciseLibraryScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [pattern, setPattern] = useState<string | null>(null);

  const { data, isLoading, error, refetch, isRefetching } = useExercises();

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
    <Screen gap={space(2)}>
      <Text variant="screenHeading">Movements</Text>

      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Search"
        placeholderTextColor={theme.colors.muted}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />

      <View style={styles.chipRow}>
        {MOVEMENT_PATTERNS.map((p) => {
          const active = pattern === p;
          return (
            <Pressable
              key={p}
              onPress={() => setPattern(active ? null : p)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text variant="label" color={active ? "surface" : "muted"}>
                {p}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : error ? (
        <View style={styles.centre}>
          <Text color="ember">{error.message}</Text>
          <Text variant="bodySmall" color="muted" onPress={() => refetch()}>
            Tap to retry
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          refreshing={isRefetching}
          onRefresh={refetch}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={null}
          ListEmptyComponent={
            <View style={styles.centre}>
              <Text color="muted">Nothing matches that.</Text>
            </View>
          }
          ListHeaderComponent={
            <Text variant="label" color="muted" style={{ paddingBottom: space(1) }}>
              {results.length} of {data?.count ?? 0}
            </Text>
          }
          renderItem={({ item }) => <ExerciseRow exercise={item} />}
        />
      )}
    </Screen>
  );
}

function ExerciseRow({ exercise }: { exercise: Exercise }) {
  return (
    <Card style={{ marginBottom: space(1) }}>
      <Text variant="body">{exercise.name}</Text>
      <Text variant="monoSmall" color="muted">
        {humanise(exercise.primaryMuscle)} · {exercise.equipment}
        {exercise.isUnilateral ? " · unilateral" : ""}
      </Text>
    </Card>
  );
}
