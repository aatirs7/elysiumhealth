/**
 * Mirrors the server's unions in backend/db/schema/train.ts.
 *
 * Duplicated rather than shared through a package, which is the convention
 * across the Elysium repos. If one side gains a value the other has to gain it
 * too, and the API validates with zod, so a drift shows up as a 400 rather
 * than as silently wrong data.
 */
export const MOVEMENT_PATTERNS = ["hinge", "squat", "push", "pull", "carry", "core", "conditioning"] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const EQUIPMENT = [
  "barbell",
  "dumbbell",
  "machine",
  "cable",
  "bodyweight",
  "kettlebell",
  "band",
  "other",
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const TRACKING_TYPES = ["weight_reps", "reps", "time", "distance"] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];

export const REP_BANDS = ["1_3", "4_6", "7_12", "high"] as const;
export type RepBand = (typeof REP_BANDS)[number];
