import * as Crypto from "expo-crypto";
import { create } from "zustand";
import { haptics } from "@/lib/haptics";
import * as local from "./localStore";
import { epley, repBandFor, type ActiveExercise, type ActiveSession, type ActiveSet, type Op } from "./types";

/**
 * The in flight session.
 *
 * While a session is active and its snapshot lives on this device, the CLIENT
 * is authoritative and the server is a write behind replica. The instant
 * `finishedAt` is acknowledged, authority flips to the server and the local
 * snapshot is deleted. There is no merge algorithm, because one person on one
 * phone does not generate genuine conflicts, and pretending otherwise buys
 * complexity for nothing.
 *
 * This is not TanStack Query state, deliberately. Query owns the library,
 * templates and history. Putting the active session in the query cache means
 * fighting refetch on focus and garbage collection while someone is mid set.
 */

const uuid = () => Crypto.randomUUID();

type SessionState = {
  session: ActiveSession | null;
  /** Bumped whenever the outbox changes, so the flusher can subscribe. */
  outboxTick: number;

  startSession: (input: StartInput) => ActiveSession | null;
  completeSet: (clientSetId: string, values: SetValues) => void;
  updateSet: (clientSetId: string, values: SetValues) => void;
  addSet: (clientExerciseId: string) => void;
  removeSet: (clientSetId: string) => void;
  setNotes: (clientExerciseId: string, notes: string) => void;
  setBlockIndex: (index: number) => void;
  startRest: (fromSetId: string, seconds: number, notificationId: string | null) => void;
  clearRest: () => void;
  finish: () => void;
  discard: () => void;
  markAcked: (throughSeq: number) => void;
  clearFinished: () => void;
};

export type SetValues = {
  weight?: number | null;
  reps?: number | null;
  rpe?: number | null;
  timeSeconds?: number | null;
  distanceMeters?: number | null;
  isWarmup?: boolean;
};

export type StartInput = {
  templateId: string | null;
  templateName: string;
  templateSnapshot: unknown;
  exercises: ActiveExercise[];
};

/**
 * Sequence numbers are per session and strictly increasing.
 *
 * Derived from the current outbox depth plus what the server has already
 * acknowledged, so it survives a relaunch without being stored separately.
 */
function nextSeq(session: ActiveSession): number {
  return session.lastAckedSeq + local.outboxDepth(session.clientSessionId) + 1;
}

/**
 * The single write path.
 *
 * Every mutation goes through here so nothing can change the session without
 * bumping the revision, emitting its ops, and hitting the disk in the same
 * transaction.
 */
function commit(
  get: () => SessionState,
  set: (partial: Partial<SessionState>) => void,
  mutate: (draft: ActiveSession) => Op[],
) {
  const current = get().session;
  if (!current) return;

  const draft: ActiveSession = JSON.parse(JSON.stringify(current));
  const ops = mutate(draft);
  draft.rev = current.rev + 1;

  let seq = nextSeq(current);
  const stamped = ops.map((op) => ({ opId: uuid(), seq: seq++, op }));

  local.persist(draft, stamped);
  set({ session: draft, outboxTick: get().outboxTick + 1 });
}

export const useSession = create<SessionState>((set, get) => ({
  // Synchronous hydration. The store is created already holding whatever was
  // on disk, so there is no frame where the app believes there is no session.
  session: local.loadSnapshot(),
  outboxTick: 0,

  startSession(input) {
    const existing = get().session;
    // Refusing here is the third of four layers preventing a duplicate
    // session. Today shows Resume instead of Start when this is the case.
    if (existing && existing.status === "active") return null;

    const session: ActiveSession = {
      clientSessionId: uuid(),
      templateId: input.templateId,
      templateName: input.templateName,
      templateSnapshot: input.templateSnapshot,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      status: "active",
      currentBlockIndex: 0,
      restTimer: null,
      exercises: input.exercises,
      rev: 1,
      lastAckedSeq: 0,
    };

    // Written to disk before any network call, so a retried start carries the
    // same id and the server's `on conflict do nothing` collapses them.
    local.persist(session, [{ opId: uuid(), seq: 1, op: { kind: "session.start", payload: { session } } }]);
    set({ session, outboxTick: get().outboxTick + 1 });
    return session;
  },

  completeSet(clientSetId, values) {
    commit(get, set, (draft) => {
      const found = findSet(draft, clientSetId);
      if (!found) return [];
      const { exercise, target } = found;

      applyValues(target, values);
      target.completedAt = new Date().toISOString();

      // The PR hint is presentation only and compares against the baseline
      // frozen at session start, so it stays consistent with the ghost text
      // the user is looking at. The server decides the real is_pr at finish.
      if (target.weight != null && target.reps != null) {
        const band = repBandFor(target.reps);
        if (band && band !== "high") {
          const prior = exercise.priorBest[band];
          const estimate = epley(target.weight, target.reps);
          target.prCandidate = prior == null || estimate > prior;
        }
      }

      if (target.prCandidate) haptics.personalRecord();
      else haptics.setComplete();

      return [{ kind: "set.upsert", payload: { clientExerciseId: exercise.clientExerciseId, set: target } }];
    });
  },

  updateSet(clientSetId, values) {
    commit(get, set, (draft) => {
      const found = findSet(draft, clientSetId);
      if (!found) return [];
      applyValues(found.target, values);
      return [
        { kind: "set.upsert", payload: { clientExerciseId: found.exercise.clientExerciseId, set: found.target } },
      ];
    });
  },

  addSet(clientExerciseId) {
    commit(get, set, (draft) => {
      const exercise = draft.exercises.find((x) => x.clientExerciseId === clientExerciseId);
      if (!exercise) return [];

      const last = exercise.sets[exercise.sets.length - 1];
      const created: ActiveSet = {
        clientSetId: uuid(),
        setIndex: exercise.sets.length,
        weight: null,
        reps: null,
        rpe: null,
        timeSeconds: null,
        distanceMeters: null,
        isWarmup: false,
        completedAt: null,
        // An added set inherits the previous set's numbers as its ghost, which
        // is what you almost always want on a bonus set.
        ghost: last ? { weight: last.weight, reps: last.reps } : null,
        prCandidate: false,
      };

      exercise.sets.push(created);
      return [{ kind: "set.upsert", payload: { clientExerciseId, set: created } }];
    });
  },

  removeSet(clientSetId) {
    commit(get, set, (draft) => {
      for (const exercise of draft.exercises) {
        const index = exercise.sets.findIndex((s) => s.clientSetId === clientSetId);
        if (index === -1) continue;
        exercise.sets.splice(index, 1);
        exercise.sets.forEach((s, i) => (s.setIndex = i));
        return [{ kind: "set.delete", payload: { clientSetId } }];
      }
      return [];
    });
  },

  setNotes(clientExerciseId, notes) {
    commit(get, set, (draft) => {
      const exercise = draft.exercises.find((x) => x.clientExerciseId === clientExerciseId);
      if (!exercise) return [];
      exercise.notes = notes;
      return [{ kind: "exercise.notes", payload: { clientExerciseId, notes } }];
    });
  },

  /** Paging is local only. There is nothing for the server to know about it. */
  setBlockIndex(index) {
    commit(get, set, (draft) => {
      draft.currentBlockIndex = index;
      return [];
    });
  },

  startRest(fromSetId, seconds, notificationId) {
    commit(get, set, (draft) => {
      draft.restTimer = {
        endsAt: new Date(Date.now() + seconds * 1000).toISOString(),
        durationSeconds: seconds,
        fromSetId,
        notificationId,
      };
      return [];
    });
  },

  clearRest() {
    commit(get, set, (draft) => {
      draft.restTimer = null;
      return [];
    });
  },

  finish() {
    commit(get, set, (draft) => {
      const finishedAt = lastCompletedAt(draft) ?? new Date().toISOString();
      draft.finishedAt = finishedAt;
      draft.status = "finishing";
      draft.restTimer = null;
      return [{ kind: "session.finish", payload: { finishedAt } }];
    });
  },

  discard() {
    commit(get, set, (draft) => {
      draft.status = "discarded";
      return [{ kind: "session.discard", payload: {} }];
    });
  },

  markAcked(throughSeq) {
    const session = get().session;
    if (!session) return;
    local.ackOutbox(session.clientSessionId, throughSeq);
    const updated = { ...session, lastAckedSeq: Math.max(session.lastAckedSeq, throughSeq) };
    local.persist(updated, []);
    set({ session: updated, outboxTick: get().outboxTick + 1 });
  },

  /**
   * Drops the local snapshot once the server has the finished session.
   *
   * Only safe when the outbox is empty, which is the flusher's job to confirm.
   */
  clearFinished() {
    const session = get().session;
    if (!session) return;
    local.clearSnapshot(session.clientSessionId);
    set({ session: null });
  },
}));

function findSet(session: ActiveSession, clientSetId: string) {
  for (const exercise of session.exercises) {
    const target = exercise.sets.find((s) => s.clientSetId === clientSetId);
    if (target) return { exercise, target };
  }
  return null;
}

function applyValues(target: ActiveSet, values: SetValues) {
  if (values.weight !== undefined) target.weight = values.weight;
  if (values.reps !== undefined) target.reps = values.reps;
  if (values.rpe !== undefined) target.rpe = values.rpe;
  if (values.timeSeconds !== undefined) target.timeSeconds = values.timeSeconds;
  if (values.distanceMeters !== undefined) target.distanceMeters = values.distanceMeters;
  if (values.isWarmup !== undefined) target.isWarmup = values.isWarmup;
}

/**
 * The timestamp of the last set actually performed.
 *
 * Finishing uses this rather than `now`, so a session left running overnight
 * reports the duration that was trained rather than fourteen hours.
 */
function lastCompletedAt(session: ActiveSession): string | null {
  let latest: string | null = null;
  for (const exercise of session.exercises) {
    for (const s of exercise.sets) {
      if (s.completedAt && (!latest || s.completedAt > latest)) latest = s.completedAt;
    }
  }
  return latest;
}

/** Total volume, for the summary screen. Warmups do not count. */
export function totalVolume(session: ActiveSession): number {
  let volume = 0;
  for (const exercise of session.exercises) {
    for (const s of exercise.sets) {
      if (s.completedAt && !s.isWarmup && s.weight != null && s.reps != null) {
        volume += s.weight * s.reps;
      }
    }
  }
  return volume;
}

export function completedSetCount(session: ActiveSession): number {
  return session.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter((s) => s.completedAt && !s.isWarmup).length,
    0,
  );
}
