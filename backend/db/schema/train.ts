import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Train.
 *
 * Enumerations are text columns plus a TypeScript union plus a CHECK
 * constraint, never pgEnum. Altering a Postgres enum under Drizzle migrations
 * is genuinely painful and this app will gain movement patterns.
 */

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

export const MOVEMENT_PATTERNS = ["hinge", "squat", "push", "pull", "carry", "core", "conditioning"] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const TRACKING_TYPES = ["weight_reps", "reps", "time", "distance"] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];

export const BLOCK_KINDS = ["single", "superset"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export const SESSION_STATUSES = ["active", "finished", "discarded"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const TEMPLATE_ORIGINS = ["scratch", "duplicate", "generated"] as const;
export type TemplateOrigin = (typeof TEMPLATE_ORIGINS)[number];

/**
 * Rep bands.
 *
 * PRs are tracked per band rather than as one global estimated 1RM. Epley
 * systematically over rewards high rep sets, and one bogus record permanently
 * suppresses every genuine PR after it. A 20 rep set lands in `high`, which is
 * recorded but never surfaced as a PR, so it cannot poison the heavy singles.
 */
export const REP_BANDS = ["1_3", "4_6", "7_12", "high"] as const;
export type RepBand = (typeof REP_BANDS)[number];

const inList = (column: string, values: readonly string[]) =>
  sql.raw(`${column} in (${values.map((v) => `'${v}'`).join(", ")})`);

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Null means a seeded library movement. Set means the user created it. */
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    /**
     * Stable natural key. The seed upserts on this, so re-running it never
     * creates duplicates and never orphans the sessions that reference the id.
     */
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    primaryMuscle: text("primary_muscle").notNull(),
    secondaryMuscles: text("secondary_muscles").array().notNull().default(sql`'{}'`),
    equipment: text("equipment").notNull(),
    movementPattern: text("movement_pattern").notNull(),
    isUnilateral: boolean("is_unilateral").notNull().default(false),
    trackingType: text("tracking_type").notNull(),
    isCustom: boolean("is_custom").notNull().default(false),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("exercises_slug_key").on(t.slug),
    index("exercises_primary_muscle_idx").on(t.primaryMuscle),
    index("exercises_movement_pattern_idx").on(t.movementPattern),
    index("exercises_equipment_idx").on(t.equipment),
    index("exercises_name_lower_idx").on(sql`lower(${t.name})`),
    check("exercises_equipment_check", inList("equipment", EQUIPMENT)),
    check("exercises_pattern_check", inList("movement_pattern", MOVEMENT_PATTERNS)),
    check("exercises_tracking_check", inList("tracking_type", TRACKING_TYPES)),
  ],
);

export const workoutTemplates = pgTable(
  "workout_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    notes: text("notes"),
    origin: text("origin").notNull().default("scratch"),
    sourceSessionId: uuid("source_session_id"),
    archived: boolean("archived").notNull().default(false),
    lastPerformedAt: timestamp("last_performed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workout_templates_user_idx").on(t.userId),
    check("workout_templates_origin_check", inList("origin", TEMPLATE_ORIGINS)),
  ],
);

/**
 * A block is either one exercise or a superset group.
 *
 * Target sets and rest belong to the block, because a superset is N rounds
 * with one rest at the end. Rep range and RPE belong to each exercise inside
 * it. Flattening these into one table would force either duplicating
 * targetSets across superset rows and then handling disagreement, or
 * nominating slot 0 as the authority, which is an unwritten rule waiting to be
 * broken.
 */
export const templateBlocks = pgTable(
  "template_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: text("kind").notNull().default("single"),
    /** For a superset this means rounds. */
    targetSets: integer("target_sets").notNull().default(3),
    /** Rest after the block, or after each round of a superset. */
    restSeconds: integer("rest_seconds").notNull().default(120),
    targetRepMin: integer("target_rep_min"),
    targetRepMax: integer("target_rep_max"),
    targetRpe: numeric("target_rpe", { precision: 3, scale: 1 }),
    notes: text("notes"),
  },
  (t) => [
    /**
     * Uniqueness on (template_id, position) is NOT declared here.
     *
     * It lives in migration 0002 as a DEFERRABLE INITIALLY DEFERRED
     * constraint, because templates replace all of their blocks in one
     * statement and data modifying CTEs share a snapshot, so a plain unique
     * index does not see the DELETE before the INSERT is checked. Drizzle
     * cannot express DEFERRABLE, and declaring a uniqueIndex here would make
     * the next generate drop the constraint and reintroduce the bug.
     */
    check("template_blocks_kind_check", inList("kind", BLOCK_KINDS)),
    check("template_blocks_reps_check", sql`target_rep_min is null or target_rep_max is null or target_rep_min <= target_rep_max`),
  ],
);

export const templateBlockExercises = pgTable(
  "template_block_exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blockId: uuid("block_id")
      .notNull()
      .references(() => templateBlocks.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id),
    /** A1, A2, A3 within the block. */
    slot: integer("slot").notNull(),
    targetRepMin: integer("target_rep_min"),
    targetRepMax: integer("target_rep_max"),
    targetRpe: numeric("target_rpe", { precision: 3, scale: 1 }),
    /** Rest between superset members. Usually zero, which is the point. */
    transitionSeconds: integer("transition_seconds"),
  },
  (t) => [
    uniqueIndex("template_block_exercises_slot_key").on(t.blockId, t.slot),
    index("template_block_exercises_exercise_idx").on(t.exerciseId),
  ],
);

/**
 * Sessions.
 *
 * History is frozen by three redundant mechanisms: the templateSnapshot jsonb,
 * the denormalised snapshot columns on session_exercises, and `set null` on
 * both templateId and exerciseId. The consequence is that the history read
 * path never joins template_blocks and never needs exercises. Rename a
 * template, reorder its blocks, swap an exercise, delete the template outright,
 * and past sessions are unchanged.
 *
 * `id` is generated on the device, not here. That is what lets a session run
 * fully offline and makes every write idempotent through `on conflict (id)`.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    templateId: uuid("template_id").references(() => workoutTemplates.id, { onDelete: "set null" }),
    templateName: text("template_name").notNull(),
    templateSnapshot: jsonb("template_snapshot").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds"),
    totalVolume: numeric("total_volume", { precision: 12, scale: 2 }),
    status: text("status").notNull().default("active"),
    notes: text("notes"),
    /** Device revision counter, for detecting a stale replay. */
    clientRev: integer("client_rev").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sessions_user_started_idx").on(t.userId, t.startedAt.desc()),
    // Only one session can be in flight, and the resume path looks it up here.
    uniqueIndex("sessions_one_active_key")
      .on(t.userId)
      .where(sql`status = 'active'`),
    check("sessions_status_check", inList("status", SESSION_STATUSES)),
  ],
);

export const sessionExercises = pgTable(
  "session_exercises",
  {
    id: uuid("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    /** Snapshots. Never re-read from exercises when rendering history. */
    exerciseName: text("exercise_name").notNull(),
    trackingType: text("tracking_type").notNull(),
    blockIndex: integer("block_index").notNull(),
    slot: integer("slot").notNull().default(0),
    targetSets: integer("target_sets"),
    targetRepMin: integer("target_rep_min"),
    targetRepMax: integer("target_rep_max"),
    targetRpe: numeric("target_rpe", { precision: 3, scale: 1 }),
    restSeconds: integer("rest_seconds"),
    /** Carried forward to the next session on the same movement. */
    notes: text("notes"),
  },
  (t) => [
    uniqueIndex("session_exercises_position_key").on(t.sessionId, t.blockIndex, t.slot),
    index("session_exercises_exercise_idx").on(t.exerciseId),
    check("session_exercises_tracking_check", inList("tracking_type", TRACKING_TYPES)),
  ],
);

export const sessionSets = pgTable(
  "session_sets",
  {
    id: uuid("id").primaryKey(),
    sessionExerciseId: uuid("session_exercise_id")
      .notNull()
      .references(() => sessionExercises.id, { onDelete: "cascade" }),
    setIndex: integer("set_index").notNull(),
    weight: numeric("weight", { precision: 7, scale: 2 }),
    reps: integer("reps"),
    rpe: numeric("rpe", { precision: 3, scale: 1 }),
    timeSeconds: integer("time_seconds"),
    distanceMeters: numeric("distance_meters", { precision: 9, scale: 2 }),
    isWarmup: boolean("is_warmup").notNull().default(false),
    /** Null means planned but not performed. */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** Epley estimate, computed and stored server side at finish. */
    e1rm: numeric("e1rm", { precision: 7, scale: 2 }),
    repBand: text("rep_band"),
    /** Only ever written by the server, in the finish route. */
    isPr: boolean("is_pr").notNull().default(false),
  },
  (t) => [
    uniqueIndex("session_sets_index_key").on(t.sessionExerciseId, t.setIndex),
    index("session_sets_completed_idx").on(t.completedAt),
    check("session_sets_rep_band_check", sql`rep_band is null or rep_band in ('1_3', '4_6', '7_12', 'high')`),
  ],
);

/**
 * Derived, and the key to three separate problems: ghost text, notes carried
 * forward, and race free PR detection.
 *
 * Keyed by rep band, which is what implements the per band PR rule.
 *
 * The PR write is a single CTE statement whose upsert carries
 * `where excluded.best_e1rm > exercise_stats.best_e1rm`. That guard is the
 * whole race answer: the record only ever advances, atomically, with no read
 * then write window. It has to be one statement because the Neon HTTP driver
 * has no interactive transactions.
 */
export const exerciseStats = pgTable(
  "exercise_stats",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    repBand: text("rep_band").notNull(),
    prMetric: text("pr_metric").notNull().default("e1rm"),
    bestE1rm: numeric("best_e1rm", { precision: 7, scale: 2 }),
    bestSetId: uuid("best_set_id"),
    bestWeight: numeric("best_weight", { precision: 7, scale: 2 }),
    bestReps: integer("best_reps"),
    bestTimeSeconds: integer("best_time_seconds"),
    bestDistanceMeters: numeric("best_distance_meters", { precision: 9, scale: 2 }),
    lastSessionId: uuid("last_session_id"),
    lastPerformedAt: timestamp("last_performed_at", { withTimezone: true }),
    /** Denormalised last working sets, so ghost text is a primary key lookup. */
    lastSets: jsonb("last_sets"),
    lastNotes: text("last_notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("exercise_stats_pkey").on(t.userId, t.exerciseId, t.repBand),
    check("exercise_stats_rep_band_check", inList("rep_band", REP_BANDS)),
  ],
);

export const templateRelations = relations(workoutTemplates, ({ many }) => ({
  blocks: many(templateBlocks),
}));

export const blockRelations = relations(templateBlocks, ({ one, many }) => ({
  template: one(workoutTemplates, {
    fields: [templateBlocks.templateId],
    references: [workoutTemplates.id],
  }),
  exercises: many(templateBlockExercises),
}));

export const blockExerciseRelations = relations(templateBlockExercises, ({ one }) => ({
  block: one(templateBlocks, {
    fields: [templateBlockExercises.blockId],
    references: [templateBlocks.id],
  }),
  exercise: one(exercises, {
    fields: [templateBlockExercises.exerciseId],
    references: [exercises.id],
  }),
}));

export const sessionRelations = relations(sessions, ({ many }) => ({
  exercises: many(sessionExercises),
}));

export const sessionExerciseRelations = relations(sessionExercises, ({ one, many }) => ({
  session: one(sessions, { fields: [sessionExercises.sessionId], references: [sessions.id] }),
  sets: many(sessionSets),
}));

export const sessionSetRelations = relations(sessionSets, ({ one }) => ({
  sessionExercise: one(sessionExercises, {
    fields: [sessionSets.sessionExerciseId],
    references: [sessionExercises.id],
  }),
}));
