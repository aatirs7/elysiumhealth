import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { trainKeys, type ExerciseFilters } from "./queryKeys";

export type Exercise = {
  id: string;
  userId: string | null;
  slug: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  movementPattern: string;
  isUnilateral: boolean;
  trackingType: "weight_reps" | "reps" | "time" | "distance";
  isCustom: boolean;
  archived: boolean;
};

type ExercisesResponse = {
  exercises: Exercise[];
  count: number;
  syncedAt: string;
};

/**
 * The library changes a few times a year, so it is fetched whole and treated
 * as permanently fresh. Creating a custom movement invalidates it explicitly,
 * which is the only thing that can change it from inside the app.
 */
export function useExercises(filters: ExerciseFilters = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.muscle) params.set("muscle", filters.muscle);
  if (filters.pattern) params.set("pattern", filters.pattern);
  if (filters.equipment) params.set("equipment", filters.equipment);

  const suffix = params.toString();

  return useQuery({
    queryKey: trainKeys.exerciseList(filters),
    queryFn: () => apiFetch<ExercisesResponse>(`/api/train/exercises${suffix ? `?${suffix}` : ""}`),
    staleTime: Infinity,
  });
}

/** Display helper. The database stores snake case grouping keys. */
export function humanise(value: string): string {
  return value.replace(/_/g, " ");
}
