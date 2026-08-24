import { apiFetch } from "@/lib/api";

/**
 * The workout log.
 *
 * The session is written ONCE, at the end, as one batch. That is deliberate
 * and it is the opposite of the offline op log in sessionStore: a routine
 * session is short, entirely local until it finishes, and the failure mode
 * that matters is a half written session rather than a lost keystroke. One
 * request that either lands or does not is easier to reason about than a
 * stream of partial ones.
 *
 * The client generates the session id, so a retry after a timeout collapses
 * onto the same row through `on conflict (id) do nothing` rather than creating
 * a duplicate workout.
 */
export interface WorkoutStepLog {
  kind: string;
  name: string;
  detail?: string;
  sets?: { weight: number | null; reps: number | null }[];
  durationSec?: number | null;
  skipped?: boolean;
}

export interface WorkoutLogInput {
  routineKey: string;
  title: string;
  note: string;
  exercises: WorkoutStepLog[];
}

export type WorkoutLogResult = {
  sessionId: string;
  totalVolume: number;
  setsLogged: number;
  personalRecords: { exercise: string; weight: number; reps: number; band: string }[];
};

export async function logWorkout(input: WorkoutLogInput): Promise<WorkoutLogResult> {
  return apiFetch<WorkoutLogResult>("/api/train/sessions/log", {
    method: "POST",
    body: {
      ...input,
      // Generated here so a retry is idempotent rather than duplicating.
      clientSessionId: globalThis.crypto.randomUUID(),
      startedAt: new Date().toISOString(),
    },
    timeoutMs: 30000,
  });
}
