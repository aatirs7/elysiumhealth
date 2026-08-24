import "../db/env";
import { sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { MUSCLES, SEED_EXERCISES, type SeedExercise } from "../db/seed/exercises";

/**
 * Seeds the movement library.
 *
 * Upserts on slug, so running it twice is a no op rather than a duplicate. The
 * row id is what sessions reference forever, and the upsert never touches it.
 *
 * Validation runs before any write. A bad muscle name or a duplicate slug is a
 * content mistake, and it is far cheaper to catch it here than to find it in
 * the library screen three weeks later.
 */

const MUSCLE_SET = new Set<string>(MUSCLES);

function validate(rows: SeedExercise[]): string[] {
  const problems: string[] = [];
  const seen = new Map<string, number>();

  rows.forEach((row, i) => {
    const at = `${row.slug} (index ${i})`;

    const previous = seen.get(row.slug);
    if (previous !== undefined) problems.push(`duplicate slug ${row.slug}, also at index ${previous}`);
    seen.set(row.slug, i);

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.slug)) problems.push(`${at}: slug is not kebab case`);
    if (row.name.trim() !== row.name) problems.push(`${at}: name has surrounding whitespace`);
    if (!MUSCLE_SET.has(row.primaryMuscle)) problems.push(`${at}: unknown primary muscle ${row.primaryMuscle}`);

    for (const muscle of row.secondaryMuscles) {
      if (!MUSCLE_SET.has(muscle)) problems.push(`${at}: unknown secondary muscle ${muscle}`);
      if (muscle === row.primaryMuscle) problems.push(`${at}: ${muscle} is both primary and secondary`);
    }

    if (new Set(row.secondaryMuscles).size !== row.secondaryMuscles.length) {
      problems.push(`${at}: repeated secondary muscle`);
    }

    // A bodyweight movement logged as weight x reps records a weight of zero
    // forever, which then poisons volume and every PR calculation for it.
    if (row.equipment === "bodyweight" && row.trackingType === "weight_reps" && !row.name.startsWith("Weighted")) {
      problems.push(`${at}: bodyweight movement tracked as weight_reps but not named Weighted`);
    }
  });

  return problems;
}

async function main() {
  const rows = SEED_EXERCISES;

  const problems = validate(rows);
  if (problems.length > 0) {
    console.error(`Seed validation failed with ${problems.length} problem(s):\n`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }

  const before = await db.execute<{ count: string }>(sql`select count(*)::text as count from exercises`);

  // Chunked because the HTTP driver sends one statement per round trip and a
  // 300 row multi values insert is a large single payload.
  const CHUNK = 50;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK);
    await db
      .insert(schema.exercises)
      .values(
        slice.map((r) => ({
          slug: r.slug,
          name: r.name,
          primaryMuscle: r.primaryMuscle,
          secondaryMuscles: r.secondaryMuscles,
          equipment: r.equipment,
          movementPattern: r.movementPattern,
          isUnilateral: r.isUnilateral,
          trackingType: r.trackingType,
          isCustom: false,
        })),
      )
      .onConflictDoUpdate({
        target: schema.exercises.slug,
        set: {
          name: sql`excluded.name`,
          primaryMuscle: sql`excluded.primary_muscle`,
          secondaryMuscles: sql`excluded.secondary_muscles`,
          equipment: sql`excluded.equipment`,
          movementPattern: sql`excluded.movement_pattern`,
          isUnilateral: sql`excluded.is_unilateral`,
          trackingType: sql`excluded.tracking_type`,
          updatedAt: new Date(),
        },
      });
  }

  const after = await db.execute<{ count: string }>(sql`select count(*)::text as count from exercises`);
  const byPattern = await db.execute<{ movement_pattern: string; count: string }>(
    sql`select movement_pattern, count(*)::text as count from exercises group by 1 order by 2 desc`,
  );

  console.log(`Seeded ${rows.length} movements.`);
  console.log(`  exercises before: ${before.rows[0].count}`);
  console.log(`  exercises after:  ${after.rows[0].count}`);
  console.log("  by movement pattern:");
  for (const r of byPattern.rows) console.log(`    ${r.movement_pattern.padEnd(14)} ${r.count}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
