import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { BlockInput, replaceBlocks, validateBlocks } from "@/lib/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Template list.
 *
 * The summary carries enough to render a card without a second request: block
 * count, the first few movement names, and when it was last performed. Opening
 * a template is then the only thing that needs the full read.
 */
export async function GET(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const rows = await db.execute<{
    id: string;
    name: string;
    notes: string | null;
    origin: string;
    last_performed_at: string | null;
    block_count: number;
    exercise_names: string[];
  }>(sql`
    select
      t.id,
      t.name,
      t.notes,
      t.origin,
      t.last_performed_at,
      count(distinct b.id)::int as block_count,
      coalesce(
        array_agg(distinct e.name) filter (where e.name is not null),
        '{}'
      ) as exercise_names
    from workout_templates t
    left join template_blocks b on b.template_id = t.id
    left join template_block_exercises be on be.block_id = b.id
    left join exercises e on e.id = be.exercise_id
    where t.user_id = ${user.id}::uuid and t.archived = false
    group by t.id
    order by t.last_performed_at desc nulls last, t.created_at desc
  `);

  return Response.json({
    templates: rows.rows.map((r) => ({
      id: r.id,
      name: r.name,
      notes: r.notes,
      origin: r.origin,
      lastPerformedAt: r.last_performed_at,
      blockCount: r.block_count,
      // Enough to recognise the session at a glance, not the whole list.
      exercisePreview: r.exercise_names.slice(0, 4),
    })),
  });
}

const CreateBody = z.object({
  name: z.string().trim().min(1).max(80),
  notes: z.string().max(1000).nullish(),
  blocks: z.array(BlockInput).max(30).default([]),
});

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const raw = await req.json().catch(() => null);
  const parsed = CreateBody.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", detail: parsed.error.issues }, { status: 400 });
  }

  const { name, notes, blocks } = parsed.data;

  const problems = validateBlocks(blocks);
  if (problems.length > 0) {
    return Response.json({ error: problems[0], detail: problems }, { status: 400 });
  }

  // Every referenced movement must exist and be visible to this user,
  // otherwise a template can be built around an id that renders as nothing.
  const referenced = [...new Set(blocks.flatMap((b) => b.exercises.map((x) => x.exerciseId)))];
  if (referenced.length > 0) {
    const found = await db
      .select({ id: schema.exercises.id })
      .from(schema.exercises)
      .where(
        and(
          inArray(schema.exercises.id, referenced),
          or(isNull(schema.exercises.userId), eq(schema.exercises.userId, user.id)),
        ),
      );
    if (found.length !== referenced.length) {
      return Response.json({ error: "One or more movements do not exist" }, { status: 400 });
    }
  }

  const [template] = await db
    .insert(schema.workoutTemplates)
    .values({ userId: user.id, name, notes: notes ?? null, origin: "scratch" })
    .returning();

  const counts = await replaceBlocks(template.id, blocks);

  return Response.json({ template: { ...template, ...counts } }, { status: 201 });
}
