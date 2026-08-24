import { useSyncExternalStore } from "react";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import {
  DEFAULT_WEEK,
  applyWeek,
  type RoutineStep,
  type Session,
} from "./routine";

/**
 * The routine override store: the owner's manual edits on top of his default
 * plan, persisted so a change survives a relaunch.
 *
 * The DEFAULT is his plan (routine.ts). An override replaces one weekday's
 * session entirely; `activeWeek` in routine.ts is kept in sync so every reader
 * (sessionFor, resolveSession, the plan page) sees edits without knowing this
 * store exists. Reset removes the override and the default returns, which is
 * why the pristine plan is never mutated.
 *
 * Stored in the keychain via SecureStore, the same place the token and the day
 * cache live. It is the owner's own config, not a secret, but SecureStore is
 * the storage this app already has and it holds a few KB of JSON fine.
 */

const KEY = "health_routine_overrides";

/** weekday index (0 = Sunday) -> the session to use instead of the default. */
let overrides: Record<number, Session> = {};
let version = 0;
let hydrated = false;
const listeners = new Set<() => void>();

function rebuild() {
  applyWeek(DEFAULT_WEEK.map((s, weekday) => overrides[weekday] ?? s));
  version += 1;
  listeners.forEach((l) => l());
}

function persist() {
  void setItemAsync(KEY, JSON.stringify(overrides)).catch(() => {});
}

/** Called once at app start, before the first routine read matters. */
export async function hydrateRoutine(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = await getItemAsync(KEY);
    if (raw) {
      overrides = JSON.parse(raw) as Record<number, Session>;
      rebuild();
    }
  } catch {
    /* No overrides yet, or unreadable: the default plan stands. */
  }
}

export function setDayOverride(weekday: number, session: Session): void {
  overrides[weekday] = session;
  persist();
  rebuild();
}

export function resetDay(weekday: number): void {
  delete overrides[weekday];
  persist();
  rebuild();
}

export function isOverridden(weekday: number): boolean {
  return overrides[weekday] !== undefined;
}

/**
 * Subscribe a component to routine changes. Returns the version, so callers
 * can pass it as a dependency to re-run their `sessionFor` reads after an edit.
 */
export function useRoutineVersion(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => version,
  );
}

/* ---- edit helpers: building a custom day from the editor ---------------- */

/** A blank strength step, for "add exercise". */
export function blankStep(): RoutineStep {
  return {
    kind: "strength",
    name: "New exercise",
    symbol: "figure.strengthtraining.traditional",
    detail: "3 × 10",
    phase: "Main",
    sets: 3,
    reps: "10",
    restSec: 90,
    weight: "",
    cue: "",
  };
}

/** Rebuild a step's `detail` from its sets/reps after an edit. */
export function withDetail(step: RoutineStep): RoutineStep {
  if (step.sets && step.reps) {
    return { ...step, detail: `${step.sets} × ${step.reps}` };
  }
  return step;
}
