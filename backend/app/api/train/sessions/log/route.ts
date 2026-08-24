import { randomUUID } from "node:crypto";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Logs a finished routine session in one batch.
 *
 * A routine session runs entirely on the phone and is written once at the end,
 * so this is a single request rather than the op log used for a free form
 * session. The client supplies the session id, so a retry after a timeout
 * collapses onto the same row instead of creating a second workout.
 *
 * Steps are matched to the seeded library by name where possible, purely so
 * history and personal records can aggregate per movement. A step that matches
 * nothing is still recorded, with a null exercise_id and its name snapshotted,
 * which is the same shape history already relies on.
 */
const SetInput = z.object({
  weight: z.number().nullable(),
  reps: z.number().int().nullable(),
});

const StepInput = z.object({
  kind: z.string().max(40),
  name: z.string().min(1).max(120),
  detail: z.string().max(200).optional(),
  sets: z.array(SetInput).max(20).optional(),
  durationSec: z.number().int().nullable().optional(),
  skipped: z.boolean().optional(),
});

const Body = z.object({
  clientSessionId: z.string().uuid(),
  routineKey: z.string().max(60),
  title: z.string().min(1).max(120),
  note: z.string().max(2000),
  startedAt: z.string().datetime(),
  exercises: z.array(StepInput).max(60),
});

/** Epley. Only meaningful for weight by reps work. */
const epley = (w: number, r: number) => (r <= 1 ? w : w * (1 + r / 30));

function repBand(reps: number): "1_3" | "4_6" | "7_12" | "high" {
  if (reps <= 3) return "1_3";
  if (reps <= 6) return "4_6";
  if (reps <= 12) return "7_12";
  return "high";
}

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", detail: parsed.error.issues }, { status: 400 });
  }

  const { clientSessionId, routineKey, title, note, startedAt, exercises } = parsed.data;

  // Idempotency. A retried log is a no op that reports the original result.
  const existing = await db
    .select({ id: schema.sessions.id })
    .from(schema.sessions)
    .where(and(eq(schema.sessions.id, clientSessionId), eq(schema.sessions.userId, user.id)))
    .limit(1);

  if (existing.length > 0) {
    return Response.json({ sessionId: clientSessionId, totalVolume: 0, setsLogged: 0, personalRecords: [], replayed: true });
  }

  const performed = exercises.filter((s) => !s.skipped);

  // Resolve step names against the library so history aggregates per movement.
  const matches = performed.length
    ? await db
        .select({ id: schema.exercises.id, name: schema.exercises.name })
        .from(schema.exercises)
        .where(
          and(
            or(...performed.map((s) => ilike(schema.exercises.name, s.name)))!,
            or(sql`${schema.exercises.userId} is null`, eq(schema.exercises.userId, user.id))!,
          ),
        )
    : [];

  const byName = new Map(matches.map((m) => [m.name.toLowerCase(), m.id]));

  const finishedAt = new Date();
  let totalVolume = 0;
  let setsLogged = 0;
  const personalRecords: { exercise: string; weight: number; reps: number; band: string }[] = [];

  const sessionExerciseRows: (typeof schema.sessionExercises.$inferInsert)[] = [];
  const setRows: (typeof schema.sessionSets.$inferInsert)[] = [];

  performed.forEach((step, index) => {
    const sessionExerciseId = randomUUID();
    const isStrength = step.kind === "strength" || step.kind === "carry";

    sessionExerciseRows.push({
      id: sessionExerciseId,
      sessionId: clientSessionId,
      exerciseId: byName.get(step.name.toLowerCase()) ?? null,
      exerciseName: step.name,
      trackingType: isStrength ? "weight_reps" : "time",
      blockIndex: index,
      slot: 0,
      notes: step.detail ?? null,
    });

    if (isStrength && step.sets?.length) {
      step.sets.forEach((set, setIndex) => {
        if (set.weight == null && set.reps == null) return;
        const band = set.reps != null ? repBand(set.reps) : null;
        const e1rm = set.weight != null && set.reps != null ? epley(set.weight, set.reps) : null;

        if (set.weight != null && set.reps != null) {
          totalVolume += set.weight * set.reps;
        }
        setsLogged += 1;

        setRows.push({
          id: randomUUID(),
          sessionExerciseId,
          setIndex,
          weight: set.weight != null ? String(set.weight) : null,
          reps: set.reps,
          completedAt: finishedAt,
          e1rm: e1rm != null ? e1rm.toFixed(2) : null,
          repBand: band,
        });
      });
    } else if (step.durationSec) {
      setRows.push({
        id: randomUUID(),
        sessionExerciseId,
        setIndex: 0,
        timeSeconds: step.durationSec,
        completedAt: finishedAt,
      });
      setsLogged += 1;
    }
  });

  const started = new Date(startedAt);
  const durationSeconds = Math.max(0, Math.round((finishedAt.getTime() - started.getTime()) / 1000));

  await db.insert(schema.sessions).values({
    id: clientSessionId,
    userId: user.id,
    templateId: null,
    templateName: title,
    templateSnapshot: { routineKey, note, exercises },
    startedAt: started,
    finishedAt,
    durationSeconds,
    totalVolume: totalVolume.toFixed(2),
    status: "finished",
    notes: note,
  });

  if (sessionExerciseRows.length) await db.insert(schema.sessionExercises).values(sessionExerciseRows);
  if (setRows.length) await db.insert(schema.sessionSets).values(setRows);

  /**
   * Personal records, in one statement per the driver's constraint.
   *
   * The guard `where excluded.best_e1rm > exercise_stats.best_e1rm` is the
   * whole race answer: the record only ever advances, atomically, with no read
   * then write window. The `high` band is recorded but never surfaced, because
   * Epley over rewards high rep sets and one bogus record would suppress every
   * genuine PR after it.
   */
  if (setRows.length) {
    const advanced = await db.execute<{ exercise_name: string; weight: string; reps: number; rep_band: string }>(sql`
      with ranked as (
        select se.exercise_id, se.exercise_name, ss.id as set_id, ss.weight, ss.reps, ss.rep_band, ss.e1rm,
               row_number() over (partition by se.exercise_id, ss.rep_band order by ss.e1rm desc) as rn
        from session_exercises se
        join session_sets ss on ss.session_exercise_id = se.id
        where se.session_id = ${clientSessionId}::uuid
          and se.exercise_id is not null
          and ss.e1rm is not null
          and ss.rep_band is not null
          and ss.rep_band <> 'high'
      ),
      top as (select * from ranked where rn = 1),
      upserted as (
        insert into exercise_stats
          (user_id, exercise_id, rep_band, pr_metric, best_e1rm, best_set_id, best_weight, best_reps, last_session_id, last_performed_at, updated_at)
        select ${user.id}::uuid, t.exercise_id, t.rep_band, 'e1rm', t.e1rm, t.set_id, t.weight, t.reps,
               ${clientSessionId}::uuid, now(), now()
        from top t
        on conflict (user_id, exercise_id, rep_band) do update
          set best_e1rm = excluded.best_e1rm,
              best_set_id = excluded.best_set_id,
              best_weight = excluded.best_weight,
              best_reps = excluded.best_reps,
              last_session_id = excluded.last_session_id,
              last_performed_at = excluded.last_performed_at,
              updated_at = now()
          where excluded.best_e1rm > exercise_stats.best_e1rm
        returning best_set_id, rep_band
      ),
      flagged as (
        update session_sets set is_pr = true
        where id in (select best_set_id from upserted)
        returning id, rep_band
      )
      select se.exercise_name, ss.weight::text as weight, ss.reps, ss.rep_band
      from flagged f
      join session_sets ss on ss.id = f.id
      join session_exercises se on se.id = ss.session_exercise_id
    `);

    for (const r of advanced.rows) {
      personalRecords.push({
        exercise: r.exercise_name,
        weight: Number(r.weight),
        reps: r.reps,
        band: r.rep_band,
      });
    }
  }

  return Response.json({ sessionId: clientSessionId, totalVolume, setsLogged, personalRecords });
}
