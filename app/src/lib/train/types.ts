import type { RepBand, TrackingType } from "./constants";

/**
 * The shape of a session while it is being trained.
 *
 * Every id here is generated on the device and becomes the server side primary
 * key verbatim. That is what makes the session work with the network off and
 * makes every write idempotent through `on conflict (id)`. There is no server
 * assigned id to wait for at any point.
 */

export type GhostSet = {
  weight: number | null;
  reps: number | null;
};

export type ActiveSet = {
  /** Becomes session_sets.id. */
  clientSetId: string;
  setIndex: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  timeSeconds: number | null;
  distanceMeters: number | null;
  isWarmup: boolean;
  /** Null means planned but not performed. */
  completedAt: string | null;
  /** Frozen at session start. Drives the ghost text, never refetched. */
  ghost: GhostSet | null;
  /** Client side hint only. The server decides the real is_pr at finish. */
  prCandidate: boolean;
};

export type ActiveExercise = {
  /** Becomes session_exercises.id. */
  clientExerciseId: string;
  exerciseId: string;
  /** Snapshots, so history never depends on the library staying still. */
  exerciseName: string;
  trackingType: TrackingType;
  blockIndex: number;
  slot: number;
  targetSets: number;
  targetRepMin: number | null;
  targetRepMax: number | null;
  targetRpe: number | null;
  restSeconds: number;
  notes: string;
  /** Best estimated 1RM per rep band before this session began. */
  priorBest: Partial<Record<RepBand, number>>;
  sets: ActiveSet[];
};

export type RestTimer = {
  /**
   * Absolute wall clock time, never a remaining duration. Backgrounding, app
   * kill and clock drift then all resolve correctly for free.
   */
  endsAt: string;
  durationSeconds: number;
  fromSetId: string;
  /** Id of the scheduled local notification, so it can be cancelled early. */
  notificationId: string | null;
};

export type SessionStatus = "active" | "finishing" | "finished" | "discarded";

export type ActiveSession = {
  /** Becomes sessions.id. Generated once, before any network call. */
  clientSessionId: string;
  templateId: string | null;
  templateName: string;
  templateSnapshot: unknown;
  startedAt: string;
  finishedAt: string | null;
  status: SessionStatus;
  currentBlockIndex: number;
  restTimer: RestTimer | null;
  exercises: ActiveExercise[];
  /** Monotonic, bumped on every mutation. */
  rev: number;
  /** Server high water mark, so the outbox knows what to drop. */
  lastAckedSeq: number;
};

/**
 * Mutations are an append only op log rather than a diff of the session.
 *
 * Ops are order preserving and individually idempotent, so a flush that half
 * succeeds cannot lose an edit or resurrect a deleted set. Sending the whole
 * session instead would make "which of these two versions is newer" a real
 * question the moment a flush times out while somebody keeps lifting.
 */
export type Op =
  | { kind: "session.start"; payload: { session: ActiveSession } }
  | { kind: "set.upsert"; payload: { clientExerciseId: string; set: ActiveSet } }
  | { kind: "set.delete"; payload: { clientSetId: string } }
  | { kind: "exercise.add"; payload: { exercise: ActiveExercise } }
  | { kind: "exercise.notes"; payload: { clientExerciseId: string; notes: string } }
  | { kind: "session.finish"; payload: { finishedAt: string } }
  | { kind: "session.discard"; payload: Record<string, never> };

export type OutboxRow = {
  opId: string;
  sessionId: string;
  seq: number;
  kind: Op["kind"];
  payload: unknown;
  createdAt: number;
};

/** Which rep band a completed set falls into. */
export function repBandFor(reps: number | null): RepBand | null {
  if (reps == null || reps < 1) return null;
  if (reps <= 3) return "1_3";
  if (reps <= 6) return "4_6";
  if (reps <= 12) return "7_12";
  return "high";
}

/**
 * Epley.
 *
 * Only meaningful for weight x reps work, and only trustworthy at moderate rep
 * counts, which is why PRs are tracked per rep band and the `high` band is
 * recorded but never surfaced.
 */
export function epley(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}
