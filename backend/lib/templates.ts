import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { BLOCK_KINDS } from "@/db/schema/train";

/**
 * Template reads and writes.
 *
 * Block edits replace the whole set rather than diffing it. Structural
 * diffing of an ordered, nested list is a bug farm, templates are tiny, and
 * history is snapshotted at session start so nothing downstream can be broken
 * by a replace.
 *
 * The replace has to be atomic, and the Neon HTTP driver has no interactive
 * transactions, so it is written as a single CTE. Postgres executes one
 * statement atomically, which gives the same guarantee without a transaction.
 */

export const BlockExerciseInput = z.object({
  exerciseId: z.string().uuid(),
  targetRepMin: z.number().int().min(1).max(100).nullish(),
  targetRepMax: z.number().int().min(1).max(100).nullish(),
  targetRpe: z.number().min(1).max(10).nullish(),
  transitionSeconds: z.number().int().min(0).max(600).nullish(),
});

export const BlockInput = z.object({
  kind: z.enum(BLOCK_KINDS).default("single"),
  targetSets: z.number().int().min(1).max(20).default(3),
  restSeconds: z.number().int().min(0).max(900).default(120),
  targetRepMin: z.number().int().min(1).max(100).nullish(),
  targetRepMax: z.number().int().min(1).max(100).nullish(),
  targetRpe: z.number().min(1).max(10).nullish(),
  notes: z.string().max(500).nullish(),
  exercises: z.array(BlockExerciseInput).min(1).max(6),
});

export type BlockInput = z.infer<typeof BlockInput>;

/**
 * Structural rules the database cannot express.
 *
 * A single block with two exercises is not a single block, and a superset with
 * one is not a superset. Letting either through means the active session
 * screen has to guess which it is, and it will guess wrong.
 */
export function validateBlocks(blocks: BlockInput[]): string[] {
  const problems: string[] = [];

  blocks.forEach((block, i) => {
    const at = `block ${i + 1}`;

    if (block.kind === "single" && block.exercises.length !== 1) {
      problems.push(`${at}: a single block must have exactly one exercise, got ${block.exercises.length}`);
    }
    if (block.kind === "superset" && block.exercises.length < 2) {
      problems.push(`${at}: a superset needs at least two exercises, got ${block.exercises.length}`);
    }
    if (block.targetRepMin != null && block.targetRepMax != null && block.targetRepMin > block.targetRepMax) {
      problems.push(`${at}: rep range is inverted`);
    }

    const ids = block.exercises.map((x) => x.exerciseId);
    if (new Set(ids).size !== ids.length) problems.push(`${at}: the same exercise appears twice`);

    block.exercises.forEach((ex, j) => {
      if (ex.targetRepMin != null && ex.targetRepMax != null && ex.targetRepMin > ex.targetRepMax) {
        problems.push(`${at} slot ${j + 1}: rep range is inverted`);
      }
    });
  });

  return problems;
}

/**
 * Replaces every block on a template in one statement.
 *
 * Block ids are generated here rather than by the database, so the
 * template_block_exercises rows can name their parent directly instead of
 * joining back on position. The foreign key still holds: Postgres checks it at
 * the end of the statement, by which point the block rows exist.
 */
export async function replaceBlocks(templateId: string, blocks: BlockInput[]) {
  const withIds = blocks.map((block, index) => ({ ...block, id: randomUUID(), position: index }));

  const blockValues = withIds.map(
    (b) =>
      sql`(${b.id}::uuid, ${templateId}::uuid, ${b.position}, ${b.kind}, ${b.targetSets}, ${b.restSeconds},
           ${b.targetRepMin ?? null}, ${b.targetRepMax ?? null}, ${b.targetRpe ?? null}, ${b.notes ?? null})`,
  );

  const exerciseRows = withIds.flatMap((b) =>
    b.exercises.map((ex, slot) => ({ ...ex, blockId: b.id, slot })),
  );

  const exerciseValues = exerciseRows.map(
    (x) =>
      sql`(${randomUUID()}::uuid, ${x.blockId}::uuid, ${x.exerciseId}::uuid, ${x.slot},
           ${x.targetRepMin ?? null}, ${x.targetRepMax ?? null}, ${x.targetRpe ?? null}, ${x.transitionSeconds ?? null})`,
  );

  // Deleting with no replacement is legitimate: an empty template.
  if (withIds.length === 0) {
    await db.delete(schema.templateBlocks).where(eq(schema.templateBlocks.templateId, templateId));
    return { blocks: 0, exercises: 0 };
  }

  const statement = sql`
    with removed as (
      delete from template_blocks where template_id = ${templateId}::uuid returning id
    ),
    new_blocks as (
      insert into template_blocks
        (id, template_id, position, kind, target_sets, rest_seconds, target_rep_min, target_rep_max, target_rpe, notes)
      values ${sql.join(blockValues, sql`, `)}
      returning id
    ),
    new_exercises as (
      insert into template_block_exercises
        (id, block_id, exercise_id, slot, target_rep_min, target_rep_max, target_rpe, transition_seconds)
      values ${sql.join(exerciseValues, sql`, `)}
      returning id
    )
    select
      (select count(*) from new_blocks)::int as blocks,
      (select count(*) from new_exercises)::int as exercises
  `;

  const result = await db.execute<{ blocks: number; exercises: number }>(statement);
  return result.rows[0];
}

/** Full template with its blocks and their exercises, ordered. */
export async function readTemplate(templateId: string, userId: string) {
  const [template] = await db
    .select()
    .from(schema.workoutTemplates)
    .where(and(eq(schema.workoutTemplates.id, templateId), eq(schema.workoutTemplates.userId, userId)))
    .limit(1);

  if (!template) return null;

  const blocks = await db
    .select()
    .from(schema.templateBlocks)
    .where(eq(schema.templateBlocks.templateId, templateId))
    .orderBy(asc(schema.templateBlocks.position));

  const blockIds = blocks.map((b) => b.id);

  const blockExercises = blockIds.length
    ? await db
        .select({
          id: schema.templateBlockExercises.id,
          blockId: schema.templateBlockExercises.blockId,
          exerciseId: schema.templateBlockExercises.exerciseId,
          slot: schema.templateBlockExercises.slot,
          targetRepMin: schema.templateBlockExercises.targetRepMin,
          targetRepMax: schema.templateBlockExercises.targetRepMax,
          targetRpe: schema.templateBlockExercises.targetRpe,
          transitionSeconds: schema.templateBlockExercises.transitionSeconds,
          name: schema.exercises.name,
          trackingType: schema.exercises.trackingType,
          primaryMuscle: schema.exercises.primaryMuscle,
          equipment: schema.exercises.equipment,
        })
        .from(schema.templateBlockExercises)
        .innerJoin(schema.exercises, eq(schema.exercises.id, schema.templateBlockExercises.exerciseId))
        .where(inArray(schema.templateBlockExercises.blockId, blockIds))
        .orderBy(asc(schema.templateBlockExercises.slot))
    : [];

  return {
    ...template,
    blocks: blocks.map((b) => ({
      ...b,
      exercises: blockExercises.filter((x) => x.blockId === b.id).sort((a, z) => a.slot - z.slot),
    })),
  };
}
