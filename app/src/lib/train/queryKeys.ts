/**
 * Query keys, as a factory rather than string literals scattered at call sites.
 *
 * The nesting matters for invalidation: invalidating `trainKeys.exercises()`
 * clears every filtered list under it in one call, which is what you want
 * after creating a custom movement.
 *
 * Note what is absent. The active session is NOT a query key. Query owns the
 * library, templates, history and last performed. The in flight session is
 * owned by the Zustand store and its local SQLite outbox, because putting it
 * here means fighting refetch on focus and garbage collection while somebody
 * is trying to log a set.
 */
export type ExerciseFilters = {
  q?: string;
  muscle?: string;
  pattern?: string;
  equipment?: string;
};

export const trainKeys = {
  all: ["train"] as const,

  exercises: () => [...trainKeys.all, "exercises"] as const,
  exerciseList: (filters: ExerciseFilters) => [...trainKeys.exercises(), "list", filters] as const,
  exercise: (id: string) => [...trainKeys.exercises(), id] as const,

  templates: () => [...trainKeys.all, "templates"] as const,
  templateList: () => [...trainKeys.templates(), "list"] as const,
  template: (id: string) => [...trainKeys.templates(), id] as const,

  sessions: () => [...trainKeys.all, "sessions"] as const,
  sessionList: () => [...trainKeys.sessions(), "list"] as const,
  session: (id: string) => [...trainKeys.sessions(), id] as const,
  /** Read exactly once, at cold start when no local snapshot exists. */
  activeSession: () => [...trainKeys.sessions(), "active"] as const,

  lastPerformed: (exerciseIds: string[]) =>
    [...trainKeys.all, "lastPerformed", [...exerciseIds].sort().join(",")] as const,

  stats: () => [...trainKeys.all, "stats"] as const,
};
