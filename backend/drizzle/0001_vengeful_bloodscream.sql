CREATE TABLE "exercise_stats" (
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"rep_band" text NOT NULL,
	"pr_metric" text DEFAULT 'e1rm' NOT NULL,
	"best_e1rm" numeric(7, 2),
	"best_set_id" uuid,
	"best_weight" numeric(7, 2),
	"best_reps" integer,
	"best_time_seconds" integer,
	"best_distance_meters" numeric(9, 2),
	"last_session_id" uuid,
	"last_performed_at" timestamp with time zone,
	"last_sets" jsonb,
	"last_notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_stats_rep_band_check" CHECK (rep_band in ('1_3', '4_6', '7_12', 'high'))
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"primary_muscle" text NOT NULL,
	"secondary_muscles" text[] DEFAULT '{}' NOT NULL,
	"equipment" text NOT NULL,
	"movement_pattern" text NOT NULL,
	"is_unilateral" boolean DEFAULT false NOT NULL,
	"tracking_type" text NOT NULL,
	"is_custom" boolean DEFAULT false NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercises_equipment_check" CHECK (equipment in ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other')),
	CONSTRAINT "exercises_pattern_check" CHECK (movement_pattern in ('hinge', 'squat', 'push', 'pull', 'carry', 'core', 'conditioning')),
	CONSTRAINT "exercises_tracking_check" CHECK (tracking_type in ('weight_reps', 'reps', 'time', 'distance'))
);
--> statement-breakpoint
CREATE TABLE "session_exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"exercise_id" uuid,
	"exercise_name" text NOT NULL,
	"tracking_type" text NOT NULL,
	"block_index" integer NOT NULL,
	"slot" integer DEFAULT 0 NOT NULL,
	"target_sets" integer,
	"target_rep_min" integer,
	"target_rep_max" integer,
	"target_rpe" numeric(3, 1),
	"rest_seconds" integer,
	"notes" text,
	CONSTRAINT "session_exercises_tracking_check" CHECK (tracking_type in ('weight_reps', 'reps', 'time', 'distance'))
);
--> statement-breakpoint
CREATE TABLE "session_sets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_exercise_id" uuid NOT NULL,
	"set_index" integer NOT NULL,
	"weight" numeric(7, 2),
	"reps" integer,
	"rpe" numeric(3, 1),
	"time_seconds" integer,
	"distance_meters" numeric(9, 2),
	"is_warmup" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"e1rm" numeric(7, 2),
	"rep_band" text,
	"is_pr" boolean DEFAULT false NOT NULL,
	CONSTRAINT "session_sets_rep_band_check" CHECK (rep_band is null or rep_band in ('1_3', '4_6', '7_12', 'high'))
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"template_id" uuid,
	"template_name" text NOT NULL,
	"template_snapshot" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_seconds" integer,
	"total_volume" numeric(12, 2),
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"client_rev" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_status_check" CHECK (status in ('active', 'finished', 'discarded'))
);
--> statement-breakpoint
CREATE TABLE "template_block_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"block_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"slot" integer NOT NULL,
	"target_rep_min" integer,
	"target_rep_max" integer,
	"target_rpe" numeric(3, 1),
	"transition_seconds" integer
);
--> statement-breakpoint
CREATE TABLE "template_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" text DEFAULT 'single' NOT NULL,
	"target_sets" integer DEFAULT 3 NOT NULL,
	"rest_seconds" integer DEFAULT 120 NOT NULL,
	"target_rep_min" integer,
	"target_rep_max" integer,
	"target_rpe" numeric(3, 1),
	"notes" text,
	CONSTRAINT "template_blocks_kind_check" CHECK (kind in ('single', 'superset')),
	CONSTRAINT "template_blocks_reps_check" CHECK (target_rep_min is null or target_rep_max is null or target_rep_min <= target_rep_max)
);
--> statement-breakpoint
CREATE TABLE "workout_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"origin" text DEFAULT 'scratch' NOT NULL,
	"source_session_id" uuid,
	"archived" boolean DEFAULT false NOT NULL,
	"last_performed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_templates_origin_check" CHECK (origin in ('scratch', 'duplicate', 'generated'))
);
--> statement-breakpoint
ALTER TABLE "exercise_stats" ADD CONSTRAINT "exercise_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_stats" ADD CONSTRAINT "exercise_stats_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_exercises" ADD CONSTRAINT "session_exercises_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_exercises" ADD CONSTRAINT "session_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_sets" ADD CONSTRAINT "session_sets_session_exercise_id_session_exercises_id_fk" FOREIGN KEY ("session_exercise_id") REFERENCES "public"."session_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_template_id_workout_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."workout_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_block_exercises" ADD CONSTRAINT "template_block_exercises_block_id_template_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."template_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_block_exercises" ADD CONSTRAINT "template_block_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_blocks" ADD CONSTRAINT "template_blocks_template_id_workout_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."workout_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_templates" ADD CONSTRAINT "workout_templates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercise_stats_pkey" ON "exercise_stats" USING btree ("user_id","exercise_id","rep_band");--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_slug_key" ON "exercises" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "exercises_primary_muscle_idx" ON "exercises" USING btree ("primary_muscle");--> statement-breakpoint
CREATE INDEX "exercises_movement_pattern_idx" ON "exercises" USING btree ("movement_pattern");--> statement-breakpoint
CREATE INDEX "exercises_equipment_idx" ON "exercises" USING btree ("equipment");--> statement-breakpoint
CREATE INDEX "exercises_name_lower_idx" ON "exercises" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "session_exercises_position_key" ON "session_exercises" USING btree ("session_id","block_index","slot");--> statement-breakpoint
CREATE INDEX "session_exercises_exercise_idx" ON "session_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE UNIQUE INDEX "session_sets_index_key" ON "session_sets" USING btree ("session_exercise_id","set_index");--> statement-breakpoint
CREATE INDEX "session_sets_completed_idx" ON "session_sets" USING btree ("completed_at");--> statement-breakpoint
CREATE INDEX "sessions_user_started_idx" ON "sessions" USING btree ("user_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_one_active_key" ON "sessions" USING btree ("user_id") WHERE status = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "template_block_exercises_slot_key" ON "template_block_exercises" USING btree ("block_id","slot");--> statement-breakpoint
CREATE INDEX "template_block_exercises_exercise_idx" ON "template_block_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE UNIQUE INDEX "template_blocks_position_key" ON "template_blocks" USING btree ("template_id","position");--> statement-breakpoint
CREATE INDEX "workout_templates_user_idx" ON "workout_templates" USING btree ("user_id");