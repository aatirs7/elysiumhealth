import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { ExerciseSymbol } from "@/components/ExerciseSymbol";
import { FloatingCard } from "@/components/FloatingCard";
import { Screen } from "@/components/Screen";
import { Type } from "@/components/Type";
import { haptics } from "@/lib/haptics";
import { modesFor, sessionFor } from "@/lib/train/routine";
import { useRoutineVersion } from "@/lib/train/routineStore";
import { useSession } from "@/lib/train/sessionStore";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/**
 * Train.
 *
 * The hero states the truth, then one primary action: the Start card, which
 * opens a small chooser when the day has more than one shape. Everything else
 * is quiet, a row into the weekly plan and a row into the library. No two
 * accent buttons stacked competing for the same tap.
 */
export default function Train() {
  const router = useRouter();
  const { t } = useTheme();
  const [chooser, setChooser] = useState(false);

  const active = useSession((s) => s.session);

  /* routineVersion is a real dependency: sessionFor reads module state that the
     editor mutates, which the linter cannot see. */
  const routineVersion = useRoutineVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const session = useMemo(() => sessionFor(new Date()), [routineVersion]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const modes = useMemo(() => modesFor(new Date()), [routineVersion]);

  const mainLifts = session.steps.filter(
    (s) => s.phase === "Main" && (s.kind === "strength" || s.kind === "carry"),
  ).length;

  const tail = session.rest
    ? "mobility, swim, plunge, sauna"
    : `${mainLifts} lifts, then swim and sauna`;

  const resuming = active?.status === "active";

  const go = (mode: string) => {
    setChooser(false);
    haptics.setComplete();
    router.push(`/workout?mode=${mode}` as Href);
  };

  const onStart = () => {
    haptics.setComplete();
    if (resuming) {
      router.push("/workout" as Href);
      return;
    }
    /* A rest day has one shape, so skip the chooser and just start it. */
    if (modes.length === 1) go(modes[0].mode);
    else setChooser(true);
  };

  return (
    <Screen title="Train">
      <View style={styles.hero}>
        <Type variant="displaySm">{resuming ? "Session in progress" : "Not yet today"}</Type>
        <Type variant="caption" tone="text2">
          {resuming ? "Pick up where you left off" : session.rest ? "Recovery day" : session.focus}
        </Type>
      </View>

      <Pressable onPress={onStart}>
        <FloatingCard padding={0}>
          <View style={styles.startInner}>
            <View style={styles.startTop}>
              <View style={styles.grow}>
                <Type variant="label" tone="text2">
                  Today
                </Type>
                <Type variant="title">{session.rest ? "Rest" : session.title}</Type>
                <Type variant="caption" tone="muted">
                  {session.focus}
                </Type>
              </View>
              <View style={[styles.symbolWell, { backgroundColor: t.accentDim, borderColor: t.card.border }]}>
                <ExerciseSymbol name={session.steps[1]?.symbol ?? session.steps[0].symbol} size={40} />
              </View>
            </View>
            <View style={[styles.startCta, { backgroundColor: t.accent }]}>
              <Type variant="body" style={{ color: t.accentInk, fontWeight: "600" }}>
                {resuming ? "Resume workout" : session.rest ? "Start recovery" : "Start workout"}
              </Type>
              <Type variant="caption" style={{ color: t.accentInk, opacity: 0.85 }}>
                {tail}
              </Type>
            </View>
          </View>
        </FloatingCard>
      </Pressable>

      {/* Quiet secondary actions. Rows, not competing buttons. */}
      <FloatingCard opaque>
        <View>
          <Pressable style={styles.row} onPress={() => router.push("/routine" as Href)}>
            <Type variant="body">Weekly plan</Type>
            <Type variant="caption" tone="muted">
              Edit any day
            </Type>
          </Pressable>
          <View style={[styles.rule, { backgroundColor: t.line }]} />
          <Pressable style={styles.row} onPress={() => router.push("/train/exercises" as Href)}>
            <Type variant="body">Movements</Type>
            <Type variant="caption" tone="muted">
              278 in the library
            </Type>
          </Pressable>
        </View>
      </FloatingCard>

      <Modal visible={chooser} transparent animationType="fade" onRequestClose={() => setChooser(false)}>
        <Pressable style={styles.backdrop} onPress={() => setChooser(false)}>
          <View style={styles.sheetWrap}>
            <FloatingCard opaque>
              <View style={{ gap: space.md }}>
                <Type variant="label" tone="text2">
                  How much time
                </Type>
                {modes.map((m) => (
                  <Pressable key={m.mode} style={styles.row} onPress={() => go(m.mode)}>
                    <Type variant="body">{m.label}</Type>
                    <Type variant="caption" tone="muted">
                      {m.detail}
                    </Type>
                  </Pressable>
                ))}
              </View>
            </FloatingCard>
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.xs, paddingTop: space.sm, paddingBottom: space.xs },
  startInner: { overflow: "hidden", borderRadius: radius.xl },
  startTop: { flexDirection: "row", alignItems: "center", gap: space.lg, padding: space.xl },
  grow: { flex: 1, gap: 2 },
  symbolWell: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  startCta: { paddingVertical: space.lg, paddingHorizontal: space.xl, gap: 2 },
  row: { paddingVertical: space.md, gap: 2 },
  rule: { height: StyleSheet.hairlineWidth },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  sheetWrap: { padding: space.gutter, paddingBottom: space.xxl * 2 },
});
