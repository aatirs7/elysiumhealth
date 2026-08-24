import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { haptics } from "@/lib/haptics";
import { Screen } from "@/components/Screen";
import { PillButton } from "@/components/controls";
import { Type } from "@/components/Type";
import { sessionForWeekday, type RoutineStep, type Session } from "@/lib/train/routine";
import {
  blankStep,
  isOverridden,
  resetDay,
  setDayOverride,
  useRoutineVersion,
  withDetail,
} from "@/lib/train/routineStore";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space, type } from "@/theme/tokens";

/**
 * The routine editor. Override the plan: edit any day's exercises, add, remove,
 * reorder, or reset back to the default. The warm-up and the recovery tail are
 * carried through untouched (they are the fixed ritual); the Main exercises are
 * what you shape here, which is what "edit the routine" actually means.
 *
 * It is one screen with two modes: the day list, and a day open for editing.
 * No dynamic routes, so it stays simple.
 */

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function RoutineEditor() {
  const routineVersion = useRoutineVersion();
  const [editing, setEditing] = useState<number | null>(null);

  if (editing !== null) {
    return (
      <DayEditor
        key={`${editing}-${routineVersion}`}
        weekday={editing}
        onDone={() => setEditing(null)}
      />
    );
  }
  return <DayList onEdit={setEditing} />;
}

function DayList({ onEdit }: { onEdit: (weekday: number) => void }) {
  const { t } = useTheme();
  useRoutineVersion();

  return (
    <Screen title="Edit routine" back>
      <Type variant="caption" tone="muted" style={styles.intro}>
        Tap a day to change its exercises. Rest days stay recovery only. Reset
        any day to return to your plan.
      </Type>
      <View style={styles.list}>
        {DAY_NAMES.map((name, weekday) => {
          const session = sessionForWeekday(weekday);
          const overridden = isOverridden(weekday);
          const rest = session.rest ?? false;
          const lifts = session.steps.filter(
            (s) => s.phase === "Main" && (s.kind === "strength" || s.kind === "carry"),
          ).length;
          return (
            <Pressable
              key={weekday}
              disabled={rest}
              onPress={() => {
                haptics.select();
                onEdit(weekday);
              }}
              style={[styles.dayRow, { backgroundColor: t.card.fill, borderColor: t.card.border }]}
            >
              <Type variant="caption" tone="muted" style={styles.dayAbbr}>
                {name.slice(0, 3)}
              </Type>
              <View style={styles.grow}>
                <Type variant="body" tone={rest ? "muted" : "text"}>
                  {rest ? "Rest" : session.title}
                </Type>
                <Type variant="caption" tone="muted">
                  {rest ? "recovery only" : `${session.focus} · ${lifts} lifts`}
                </Type>
              </View>
              {overridden ? (
                <View style={[styles.badge, { backgroundColor: t.accentDim }]}>
                  <Type variant="caption" tone="accent">
                    edited
                  </Type>
                </View>
              ) : null}
              {!rest ? <View style={[styles.chevron, { borderColor: t.muted }]} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

type EditRow = {
  name: string;
  sets: string;
  reps: string;
  weight: string;
  rest: string;
  base: RoutineStep;
};

function toRow(step: RoutineStep): EditRow {
  return {
    name: step.name,
    sets: step.sets ? String(step.sets) : "",
    reps: step.reps ?? "",
    weight: step.weight ?? "",
    rest: step.restSec ? String(step.restSec) : "",
    base: step,
  };
}

function DayEditor({ weekday, onDone }: { weekday: number; onDone: () => void }) {
  const { t } = useTheme();
  const original = useMemo(() => sessionForWeekday(weekday), [weekday]);

  const warmup = useMemo(() => original.steps.filter((s) => s.phase === "Warm-up"), [original]);
  const recovery = useMemo(() => original.steps.filter((s) => s.phase === "Recovery"), [original]);
  const [title, setTitle] = useState(original.title);
  const [rows, setRows] = useState<EditRow[]>(() =>
    original.steps.filter((s) => s.phase === "Main").map(toRow),
  );

  const update = (i: number, patch: Partial<EditRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const remove = (i: number) => setRows((prev) => prev.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) =>
    setRows((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const add = () => {
    haptics.select();
    setRows((prev) => [...prev, toRow(blankStep())]);
  };

  const save = () => {
    const mainSteps: RoutineStep[] = rows
      .filter((r) => r.name.trim() !== "")
      .map((r) =>
        withDetail({
          ...r.base,
          name: r.name.trim(),
          sets: r.sets.trim() === "" ? undefined : Number(r.sets),
          reps: r.reps.trim() === "" ? undefined : r.reps.trim(),
          weight: r.weight.trim() === "" ? "" : r.weight.trim(),
          restSec: r.rest.trim() === "" ? undefined : Number(r.rest),
          phase: "Main",
        }),
      );
    const next: Session = {
      ...original,
      title: title.trim() === "" ? original.title : title.trim(),
      steps: [...warmup, ...mainSteps, ...recovery],
    };
    setDayOverride(weekday, next);
    haptics.select();
    onDone();
  };

  return (
    <Screen title={DAY_NAMES[weekday]} back>
      <View style={styles.titleRow}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Session name"
          placeholderTextColor={t.muted}
          style={[
            styles.titleField,
            { color: t.text, backgroundColor: t.card.fill, borderColor: t.card.border },
          ]}
        />
        {isOverridden(weekday) ? (
          <Pressable
            onPress={() => {
              haptics.select();
              resetDay(weekday);
              onDone();
            }}
            style={styles.reset}
          >
            <Type variant="caption" tone="accent">
              Reset to plan
            </Type>
          </Pressable>
        ) : null}
      </View>

      <Type variant="label" tone="text2" style={styles.sectionLabel}>
        Warm-up (fixed)
      </Type>
      {warmup.map((s, i) => (
        <View key={i} style={styles.fixedRow}>
          <Type variant="caption" tone="muted">
            {s.name} · {s.detail}
          </Type>
        </View>
      ))}

      <Type variant="label" tone="text2" style={styles.sectionLabel}>
        Exercises
      </Type>
      {rows.map((row, i) => (
        <View key={i} style={[styles.card, { backgroundColor: t.card.fill, borderColor: t.card.border }]}>
          <View style={styles.cardTop}>
            <TextInput
              value={row.name}
              onChangeText={(v) => update(i, { name: v })}
              placeholder="Exercise"
              placeholderTextColor={t.muted}
              style={[styles.nameField, { color: t.text }]}
            />
            <Pressable onPress={() => remove(i)} hitSlop={8} style={styles.removeBtn}>
              <View style={[styles.removeBar, { backgroundColor: t.muted }]} />
            </Pressable>
          </View>
          <View style={styles.fieldsRow}>
            <MiniField label="sets" value={row.sets} onChange={(v) => update(i, { sets: v })} />
            <MiniField label="reps" value={row.reps} onChange={(v) => update(i, { reps: v })} />
            <MiniField label="weight" value={row.weight} onChange={(v) => update(i, { weight: v })} wide />
            <MiniField label="rest s" value={row.rest} onChange={(v) => update(i, { rest: v })} />
          </View>
          <View style={styles.reorder}>
            <Pressable onPress={() => move(i, -1)} disabled={i === 0} hitSlop={8} style={styles.arrowBtn}>
              <View style={[styles.arrow, { borderColor: i === 0 ? t.card.border : t.text2, transform: [{ rotate: "-45deg" }] }]} />
            </Pressable>
            <Pressable onPress={() => move(i, 1)} disabled={i === rows.length - 1} hitSlop={8} style={styles.arrowBtn}>
              <View style={[styles.arrow, { borderColor: i === rows.length - 1 ? t.card.border : t.text2, transform: [{ rotate: "135deg" }] }]} />
            </Pressable>
          </View>
        </View>
      ))}

      <Pressable onPress={add} style={[styles.addRow, { borderColor: t.card.border }]}>
        <Type variant="body" tone="accent">
          + Add exercise
        </Type>
      </Pressable>

      <Type variant="label" tone="text2" style={styles.sectionLabel}>
        Recovery (fixed)
      </Type>
      {recovery.map((s, i) => (
        <View key={i} style={styles.fixedRow}>
          <Type variant="caption" tone="muted">
            {s.name} · {s.detail}
          </Type>
        </View>
      ))}

      <View style={styles.saveWrap}>
        <PillButton label="Save routine" onPress={async () => save()} />
      </View>
    </Screen>
  );
}

function MiniField({
  label,
  value,
  onChange,
  wide = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  wide?: boolean;
}) {
  const { t } = useTheme();
  return (
    <View style={[styles.mini, wide && styles.miniWide]}>
      <Type variant="caption" tone="muted" style={styles.miniLabel}>
        {label}
      </Type>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="-"
        placeholderTextColor={t.muted}
        style={[styles.miniField, { color: t.text, backgroundColor: t.card.fillSolid, borderColor: t.card.border }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: space.sm },
  list: { gap: space.sm },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dayAbbr: { width: 34 },
  grow: { flex: 1 },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 1.5,
    borderTopWidth: 1.5,
    transform: [{ rotate: "45deg" }],
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  titleField: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    fontSize: type.title.size,
    fontFamily: type.title.family,
  },
  reset: { paddingHorizontal: space.sm },
  sectionLabel: { marginTop: space.sm },
  fixedRow: { paddingVertical: 4, paddingHorizontal: space.sm },
  card: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    gap: space.sm,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  nameField: { flex: 1, minHeight: 40, fontSize: type.body.size, fontWeight: "600" },
  removeBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  removeBar: { width: 14, height: 2, borderRadius: 1 },
  fieldsRow: { flexDirection: "row", gap: space.sm },
  mini: { flex: 1, gap: 2 },
  miniWide: { flex: 1.4 },
  miniLabel: { marginLeft: 2 },
  miniField: {
    minHeight: 40,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.sm,
    textAlign: "center",
  },
  reorder: { flexDirection: "row", justifyContent: "flex-end", gap: space.md },
  arrowBtn: { width: 28, height: 24, alignItems: "center", justifyContent: "center" },
  arrow: { width: 8, height: 8, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
  addRow: {
    alignItems: "center",
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: "dashed",
  },
  saveWrap: { marginTop: space.lg },
});
