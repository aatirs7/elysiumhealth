import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptics } from "@/lib/haptics";
import { Background } from "@/background/Background";
import { logWorkout, type WorkoutStepLog } from "@/lib/train/logWorkout";
import { ExerciseSymbol } from "@/components/ExerciseSymbol";
import { PillButton } from "@/components/controls";
import { Type } from "@/components/Type";
import {
  prefillWeight,
  resolveSession,
  type RoutineStep,
  type WorkoutMode,
} from "@/lib/train/routine";
import { mmss, useCountdown } from "@/lib/train/useCountdown";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space, type } from "@/theme/tokens";

/**
 * The guided workout. One step on screen at a time, sized to be read across a
 * gym at arm's length: the symbol, the name, what to do, and exactly one thing
 * to log or time. Strength steps log sets and auto-rest between them; the pool,
 * sauna and plunge steps are timers. Back and Next move through; the last step
 * finishes and writes the whole session.
 *
 * State is kept here and written ONCE at the end (logWorkout, one batch), so
 * the walk itself is free and nothing half-finished ever reaches the database.
 */

const isLogged = (kind: string) => kind === "strength" || kind === "carry";

type SetLog = { weight: string; reps: string; done: boolean };
type StepState = { sets: SetLog[]; done: boolean; skipped: boolean };

export default function Workout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTheme();

  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const session = useMemo(
    () => resolveSession(new Date(), (mode as WorkoutMode) ?? "full"),
    [mode],
  );
  const steps = session.steps;
  const [index, setIndex] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const [saving, setSaving] = useState(false);

  /* One immutable state slot per step. Strength gets a row per set. Updates go
     through updateStep with a fresh object, which is what the React compiler
     wants and what keeps a set edit from silently sharing a reference. */
  const [states, setStates] = useState<StepState[]>(() =>
    steps.map((s) => ({
      sets: isLogged(s.kind)
        ? Array.from({ length: s.sets ?? 0 }, () => ({
            weight: prefillWeight(s.weight),
            reps: "",
            done: false,
          }))
        : [],
      done: false,
      skipped: false,
    })),
  );
  const updateStep = (i: number, updater: (s: StepState) => StepState) =>
    setStates((prev) => prev.map((s, idx) => (idx === i ? updater(s) : s)));

  const step = steps[index];
  const st = states[index];
  const isLast = index === steps.length - 1;
  const progress = (index + 1) / steps.length;

  const goNext = () => {
    haptics.setComplete();
    /* Advancing past a timed step counts it done; strength logs per checked
       set, so it is left alone. */
    if (!isLogged(steps[index].kind)) {
      updateStep(index, (s) => ({ ...s, done: true }));
    }
    if (isLast) return;
    setIndex((i) => Math.min(i + 1, steps.length - 1));
  };
  const goBack = () => {
    haptics.setComplete();
    setIndex((i) => Math.max(i - 1, 0));
  };

  const finish = async () => {
    setSaving(true);
    /* Mark the last step (the plunge, a timed step) done without waiting on a
       setState round trip, so the summary counts it. */
    const finalStates = states.map((s, i) =>
      i === index && !isLogged(steps[i].kind) ? { ...s, done: true } : s,
    );
    try {
      const exercises: WorkoutStepLog[] = steps.map((s, i) => {
        const state = finalStates[i];
        if (isLogged(s.kind)) {
          return {
            kind: s.kind,
            name: s.name,
            detail: s.detail,
            sets: state.sets
              .filter((row) => row.done)
              .map((row) => ({
                weight: row.weight.trim() === "" ? null : Number(row.weight),
                reps: row.reps.trim() === "" ? null : Number(row.reps),
              })),
            skipped: state.skipped,
          };
        }
        return {
          kind: s.kind,
          name: s.name,
          detail: s.detail,
          durationSec: s.durationSec ?? null,
          skipped: state.skipped || !state.done,
        };
      });

      await logWorkout({
        routineKey: session.key,
        title: session.title,
        note: summarize(session.title, steps, finalStates),
        exercises,
      });
      haptics.setComplete();
      /* Straight back to Train, which refreshes on focus and will show the
         day as trained with the summary note. */
      router.back();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Background>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          hitSlop={12}
          onPress={() => setConfirmExit(true)}
          accessibilityLabel="Exit workout"
          style={styles.close}
        >
          <View style={[styles.closeBar, { backgroundColor: t.text2, transform: [{ rotate: "45deg" }] }]} />
          <View style={[styles.closeBar, { backgroundColor: t.text2, transform: [{ rotate: "-45deg" }] }]} />
        </Pressable>
        <View style={styles.topText}>
          <Type variant="label" tone="text2">
            {session.title}
          </Type>
          <Type variant="caption" tone="muted">
            {step.phase} · {index + 1} of {steps.length}
          </Type>
        </View>
        <View style={styles.close} />
      </View>

      {/* Progress rail. */}
      <View style={[styles.rail, { backgroundColor: t.card.border }]}>
        <View style={[styles.railFill, { width: `${progress * 100}%`, backgroundColor: t.accent }]} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space.gutter,
          paddingBottom: insets.bottom + 96,
          alignItems: "center",
          gap: space.md,
        }}
      >
        <View style={styles.symbolWell}>
          <ExerciseSymbol name={step.symbol} size={96} animate />
        </View>

        <Type variant="displaySm" tone="text" style={styles.name}>
          {step.name}
        </Type>
        <View style={styles.metaRow}>
          <View style={[styles.pill, { backgroundColor: t.accentDim }]}>
            <Type variant="caption" tone="accent">
              {step.detail}
            </Type>
          </View>
          {step.weight && step.weight !== "light" ? (
            <View style={[styles.pill, { backgroundColor: t.card.fill, borderColor: t.card.border, borderWidth: StyleSheet.hairlineWidth }]}>
              <Type variant="caption" tone="text2">
                {step.weight}
              </Type>
            </View>
          ) : null}
          {step.rpe ? (
            <Type variant="caption" tone="muted">
              RPE {step.rpe}
            </Type>
          ) : null}
        </View>
        {step.where ? (
          <Type variant="caption" tone="muted">
            {step.where}
          </Type>
        ) : null}
        {step.superset ? (
          <View style={[styles.supersetTag, { backgroundColor: t.accent }]}>
            <Type variant="caption" style={{ color: t.accentInk, fontWeight: "600" }}>
              SUPERSET · straight into the next
            </Type>
          </View>
        ) : null}
        <Type variant="body" tone="text2" style={styles.cue}>
          {step.cue}
        </Type>

        {isLogged(step.kind) ? (
          <StrengthLogger
            step={step}
            state={st}
            onUpdate={(u) => updateStep(index, u)}
          />
        ) : (
          <TimedStep step={step} state={st} onUpdate={(u) => updateStep(index, u)} />
        )}
      </ScrollView>

      {/* Footer nav. */}
      <View
        style={[
          styles.footer,
          {
            paddingBottom: insets.bottom + space.md,
            backgroundColor: t.card.fillSolid,
            borderTopColor: t.card.border,
          },
        ]}
      >
        <Pressable
          onPress={goBack}
          disabled={index === 0}
          style={[styles.navBtn, { opacity: index === 0 ? 0.35 : 1 }]}
        >
          <Type variant="body" tone="text2">
            Back
          </Type>
        </Pressable>
        <View style={styles.navPrimary}>
          {isLast ? (
            <PillButton label="Finish workout" disabled={saving} onPress={finish} />
          ) : (
            <PillButton label="Next" onPress={async () => goNext()} />
          )}
        </View>
      </View>

      <Modal visible={confirmExit} transparent animationType="fade">
        <Pressable style={styles.scrim} onPress={() => setConfirmExit(false)} />
        <View style={styles.confirmWrap} pointerEvents="box-none">
          <View style={[styles.confirm, { backgroundColor: t.card.fillSolid, borderColor: t.card.border }]}>
            <Type variant="title" tone="text">
              Leave the workout?
            </Type>
            <Type variant="caption" tone="muted" style={styles.confirmText}>
              Nothing is logged until you finish.
            </Type>
            <PillButton
              label="Leave"
              kind="quiet"
              onPress={async () => {
                setConfirmExit(false);
                router.back();
              }}
            />
            <PillButton label="Keep going" onPress={async () => setConfirmExit(false)} />
          </View>
        </View>
      </Modal>
    </Background>
  );
}

/**
 * The set logger. A row per set: weight, reps, and a check. Checking a set
 * starts the rest timer, because the moment you finish a set is the moment rest
 * begins, and making the athlete start a timer by hand is the friction this
 * whole screen exists to remove.
 */
function StrengthLogger({
  step,
  state,
  onUpdate,
}: {
  step: RoutineStep;
  state: StepState;
  onUpdate: (updater: (s: StepState) => StepState) => void;
}) {
  const { t } = useTheme();
  const rest = useCountdown(step.restSec ?? 60, () => {
    haptics.setComplete();
  });

  const setField = (i: number, field: "weight" | "reps", value: string) =>
    onUpdate((s) => ({
      ...s,
      sets: s.sets.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)),
    }));

  const toggleSet = (i: number) => {
    const willBeDone = !state.sets[i].done;
    onUpdate((s) => ({
      ...s,
      sets: s.sets.map((r, idx) => (idx === i ? { ...r, done: willBeDone } : r)),
    }));
    if (willBeDone) {
      haptics.setComplete();
      rest.reset(step.restSec ?? 60);
      rest.start();
    }
  };

  return (
    <View style={styles.block}>
      {state.sets.map((row, i) => (
        <View
          key={i}
          style={[
            styles.setRow,
            { backgroundColor: t.card.fill, borderColor: row.done ? t.accent : t.card.border },
          ]}
        >
          <Type variant="label" tone={row.done ? "accent" : "muted"} style={styles.setNo}>
            {i + 1}
          </Type>
          <SetField
            value={row.weight}
            placeholder="lb"
            onChangeText={(v) => setField(i, "weight", v)}
          />
          <Type variant="caption" tone="muted">
            ×
          </Type>
          <SetField
            value={row.reps}
            placeholder={step.reps ?? "reps"}
            onChangeText={(v) => setField(i, "reps", v)}
          />
          <Pressable
            onPress={() => toggleSet(i)}
            hitSlop={8}
            style={[
              styles.check,
              { borderColor: row.done ? t.accent : t.muted, backgroundColor: row.done ? t.accent : "transparent" },
            ]}
            accessibilityLabel={`Set ${i + 1} ${row.done ? "done" : "not done"}`}
          >
            {row.done ? <View style={[styles.tick, { borderColor: t.accentInk }]} /> : null}
          </Pressable>
        </View>
      ))}

      {rest.running ? (
        <View style={[styles.restBar, { backgroundColor: t.accentDim }]}>
          <Type variant="body" tone="accent">
            Rest {mmss(rest.remaining)}
          </Type>
          <Pressable onPress={rest.pause} hitSlop={8}>
            <Type variant="caption" tone="muted">
              skip
            </Type>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function SetField(props: {
  value: string;
  placeholder: string;
  onChangeText: (v: string) => void;
}) {
  const { t } = useTheme();
  return (
    <TextInput
      value={props.value}
      onChangeText={props.onChangeText}
      placeholder={props.placeholder}
      placeholderTextColor={t.muted}
      keyboardType="numbers-and-punctuation"
      style={[
        styles.setField,
        { color: t.text, backgroundColor: t.card.fillSolid, borderColor: t.card.border, fontSize: type.body.size },
      ]}
    />
  );
}

/**
 * The pool, sauna and plunge steps: a big countdown from the suggested
 * duration, start and pause, or just mark it done. The timer is a suggestion,
 * not a gate; some days the plunge is thirty seconds and that is the honest
 * thing to log.
 */
function TimedStep({
  step,
  onUpdate,
}: {
  step: RoutineStep;
  state: StepState;
  onUpdate: (updater: (s: StepState) => StepState) => void;
}) {
  const { t } = useTheme();
  const timer = useCountdown(step.durationSec ?? 60, () => {
    onUpdate((s) => ({ ...s, done: true }));
    haptics.setComplete();
  });
  const total = step.durationSec ?? 60;
  const elapsed = 1 - timer.remaining / total;

  const caption = timer.running
    ? "tap to pause"
    : timer.remaining === 0
      ? "done. Next when you're ready"
      : timer.remaining < total
        ? "tap to resume"
        : "tap to start";

  return (
    <View style={styles.block}>
      {/* The structured swim set, when the step carries one. */}
      {step.lines ? (
        <View style={[styles.lines, { backgroundColor: t.card.fill, borderColor: t.card.border }]}>
          {step.lines.map((line, i) => (
            <View key={i} style={styles.lineRow}>
              <View style={[styles.lineDot, { backgroundColor: t.accent }]} />
              <Type variant="caption" tone="text2" style={styles.grow}>
                {line}
              </Type>
            </View>
          ))}
        </View>
      ) : null}

      {/* One control: the ring itself. Tap to start, pause, or resume. This is
          the only timer control, so nothing competes with the footer's Next. */}
      <Pressable
        onPress={() => {
          haptics.setComplete();
          if (timer.running) timer.pause();
          else if (timer.remaining === 0) timer.reset();
          else timer.start();
        }}
        style={styles.timerWrap}
        accessibilityLabel={caption}
      >
        <View style={[styles.timerRing, { borderColor: timer.running ? t.accent : t.card.border }]}>
          <View style={styles.timerFillTrack}>
            <View style={[styles.timerFill, { height: `${elapsed * 100}%`, backgroundColor: t.accentDim }]} />
          </View>
          <Type variant="display" tone="text">
            {mmss(timer.remaining)}
          </Type>
          <Type variant="caption" tone="muted" style={styles.timerCaption}>
            {caption}
          </Type>
        </View>
      </Pressable>
    </View>
  );
}

/** A short human summary the Train screen and the desktop already render. */
function summarize(title: string, steps: RoutineStep[], state: StepState[]): string {
  /* A CLEAN, short note, not a verbose readout. The per-exercise detail is
     stored in workout_sessions; the note that shows on Train and Home is just
     the session and how much of it landed, e.g. "Pull 2 · 6 lifts, sauna". */
  let lifts = 0;
  const recovery: string[] = [];
  steps.forEach((s, i) => {
    const done = state[i];
    if (isLogged(s.kind)) {
      if (done.sets.some((r) => r.done)) lifts += 1;
    } else if (done.done && s.phase === "Recovery") {
      recovery.push(s.name.toLowerCase());
    }
  });
  const bits: string[] = [];
  if (lifts > 0) bits.push(`${lifts} lift${lifts === 1 ? "" : "s"}`);
  bits.push(...recovery);
  return bits.length ? `${title} · ${bits.join(", ")}` : title;
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
  },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  closeBar: { position: "absolute", width: 16, height: 2, borderRadius: 1 },
  topText: { alignItems: "center", gap: 2 },
  rail: { height: 3, marginHorizontal: space.gutter, borderRadius: 2, overflow: "hidden" },
  railFill: { height: "100%", borderRadius: 2 },
  symbolWell: { paddingTop: space.xl, paddingBottom: space.sm, alignItems: "center", justifyContent: "center", minHeight: 120 },
  name: { textAlign: "center" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  pill: { paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill },
  supersetTag: { paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill },
  cue: { textAlign: "center", maxWidth: 320 },
  block: { width: "100%", gap: space.sm, marginTop: space.md },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  setNo: { width: 20, textAlign: "center" },
  setField: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    textAlign: "center",
  },
  check: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tick: {
    width: 11,
    height: 6,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: "-45deg" }],
    marginTop: -2,
  },
  restBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    marginTop: space.xs,
  },
  lines: {
    width: "100%",
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  lineRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  lineDot: { width: 5, height: 5, borderRadius: 3 },
  timerWrap: { alignItems: "center", paddingVertical: space.lg },
  timerRing: {
    width: 216,
    height: 216,
    borderRadius: 108,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    gap: space.xs,
  },
  timerFillTrack: { position: "absolute", bottom: 0, left: 0, right: 0, top: 0, justifyContent: "flex-end" },
  timerFill: { width: "100%" },
  timerCaption: {},
  grow: { flex: 1 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.gutter,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { paddingHorizontal: space.lg, paddingVertical: space.md },
  navPrimary: { flex: 1 },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  confirmWrap: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center", padding: space.gutter },
  confirm: { width: "100%", borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md },
  confirmText: {},
});
