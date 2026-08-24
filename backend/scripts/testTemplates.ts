import "../db/env";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { readTemplate, replaceBlocks, validateBlocks, type BlockInput } from "../lib/templates";

/**
 * Exercises the template write path against the real database.
 *
 * The thing actually under test is whether the foreign key from
 * template_block_exercises to template_blocks holds when both are inserted by
 * different CTEs of a single statement. Postgres checks foreign keys at the end
 * of the statement, so it should, but "should" is not a guarantee and this is
 * load bearing for every template write in the app.
 *
 * Cleans up after itself. Safe to run against the live database.
 */

let failures = 0;

function check(label: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  pass  ${label}`);
  } else {
    failures++;
    console.log(`  FAIL  ${label}${detail ? `  (${detail})` : ""}`);
  }
}

async function main() {
  const [user] = await db
    .insert(schema.users)
    .values({ clerkId: `test_${Date.now()}`, email: `test_${Date.now()}@example.invalid` })
    .returning();

  const picks = await db
    .select({ id: schema.exercises.id, name: schema.exercises.name })
    .from(schema.exercises)
    .limit(4);

  const [a, b, c, d] = picks;

  try {
    const [template] = await db
      .insert(schema.workoutTemplates)
      .values({ userId: user.id, name: "Test Upper A" })
      .returning();

    // A single block and a superset in one template, which is the shape the
    // active session screen has to page through.
    const blocks: BlockInput[] = [
      {
        kind: "single",
        targetSets: 4,
        restSeconds: 180,
        targetRepMin: 4,
        targetRepMax: 6,
        targetRpe: 8,
        notes: null,
        exercises: [{ exerciseId: a.id }],
      },
      {
        kind: "superset",
        targetSets: 3,
        restSeconds: 90,
        targetRepMin: 8,
        targetRepMax: 12,
        targetRpe: null,
        notes: null,
        exercises: [
          { exerciseId: b.id, transitionSeconds: 0 },
          { exerciseId: c.id, transitionSeconds: 0 },
        ],
      },
    ];

    const counts = await replaceBlocks(template.id, blocks);
    check("CTE insert returns both counts", counts.blocks === 2 && counts.exercises === 3, JSON.stringify(counts));

    const read = await readTemplate(template.id, user.id);
    check("template reads back", read !== null);
    check("block count", read?.blocks.length === 2, `got ${read?.blocks.length}`);
    check("blocks ordered by position", read?.blocks[0].position === 0 && read?.blocks[1].position === 1);
    check("single block has one exercise", read?.blocks[0].exercises.length === 1);
    check("superset has two exercises", read?.blocks[1].exercises.length === 2);
    check("superset slots are 0 then 1", read?.blocks[1].exercises.map((x) => x.slot).join(",") === "0,1");
    check("exercise names joined in", read?.blocks[0].exercises[0].name === a.name);
    check("block targets survive", read?.blocks[0].targetSets === 4 && read?.blocks[0].restSeconds === 180);

    // Replace with a different shape. The old rows must be gone, not merged.
    const replaced = await replaceBlocks(template.id, [
      {
        kind: "single",
        targetSets: 5,
        restSeconds: 120,
        targetRepMin: null,
        targetRepMax: null,
        targetRpe: null,
        notes: null,
        exercises: [{ exerciseId: d.id }],
      },
    ]);
    check("replace returns new counts", replaced.blocks === 1 && replaced.exercises === 1, JSON.stringify(replaced));

    const after = await readTemplate(template.id, user.id);
    check("replace removed old blocks", after?.blocks.length === 1, `got ${after?.blocks.length}`);
    check("replace kept the new exercise", after?.blocks[0].exercises[0].name === d.name);

    const orphans = await db.execute<{ n: number }>(sql`
      select count(*)::int as n from template_block_exercises be
      left join template_blocks tb on tb.id = be.block_id
      where tb.id is null
    `);
    check("no orphaned block exercises anywhere", orphans.rows[0].n === 0, `${orphans.rows[0].n} orphans`);

    // Empty replace is legitimate and must not throw.
    const emptied = await replaceBlocks(template.id, []);
    check("empty replace clears blocks", emptied.blocks === 0);
    const afterEmpty = await readTemplate(template.id, user.id);
    check("template survives having no blocks", afterEmpty?.blocks.length === 0);

    // Structural validation.
    check(
      "rejects single block with two exercises",
      validateBlocks([
        { kind: "single", targetSets: 3, restSeconds: 60, exercises: [{ exerciseId: a.id }, { exerciseId: b.id }] } as BlockInput,
      ]).length > 0,
    );
    check(
      "rejects superset with one exercise",
      validateBlocks([
        { kind: "superset", targetSets: 3, restSeconds: 60, exercises: [{ exerciseId: a.id }] } as BlockInput,
      ]).length > 0,
    );
    check(
      "rejects inverted rep range",
      validateBlocks([
        { kind: "single", targetSets: 3, restSeconds: 60, targetRepMin: 12, targetRepMax: 5, exercises: [{ exerciseId: a.id }] } as BlockInput,
      ]).length > 0,
    );
    check(
      "rejects duplicate exercise in a superset",
      validateBlocks([
        { kind: "superset", targetSets: 3, restSeconds: 60, exercises: [{ exerciseId: a.id }, { exerciseId: a.id }] } as BlockInput,
      ]).length > 0,
    );
    check(
      "accepts a valid superset",
      validateBlocks([
        { kind: "superset", targetSets: 3, restSeconds: 60, exercises: [{ exerciseId: a.id }, { exerciseId: b.id }] } as BlockInput,
      ]).length === 0,
    );
  } finally {
    // Cascades through templates, blocks and block exercises.
    await db.delete(schema.users).where(eq(schema.users.id, user.id));
  }

  console.log();
  if (failures > 0) {
    console.log(`${failures} check(s) failed.`);
    process.exit(1);
  }
  console.log("All template checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
