import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { BlockInput, readTemplate, replaceBlocks, validateBlocks } from "@/lib/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const Id = z.string().uuid();

export async function GET(req: Request, { params }: Params) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!Id.safeParse(id).success) return Response.json({ error: "Invalid id" }, { status: 400 });

  const template = await readTemplate(id, user.id);
  if (!template) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json({ template });
}

const PatchBody = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  notes: z.string().max(1000).nullish(),
  /** Omitting blocks leaves them alone. Sending them replaces all of them. */
  blocks: z.array(BlockInput).max(30).optional(),
});

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!Id.safeParse(id).success) return Response.json({ error: "Invalid id" }, { status: 400 });

  const raw = await req.json().catch(() => null);
  const parsed = PatchBody.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", detail: parsed.error.issues }, { status: 400 });
  }

  const owned = await db
    .select({ id: schema.workoutTemplates.id })
    .from(schema.workoutTemplates)
    .where(and(eq(schema.workoutTemplates.id, id), eq(schema.workoutTemplates.userId, user.id)))
    .limit(1);

  if (owned.length === 0) return Response.json({ error: "Not found" }, { status: 404 });

  const { name, notes, blocks } = parsed.data;

  if (blocks) {
    const problems = validateBlocks(blocks);
    if (problems.length > 0) {
      return Response.json({ error: problems[0], detail: problems }, { status: 400 });
    }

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
  }

  if (name !== undefined || notes !== undefined) {
    await db
      .update(schema.workoutTemplates)
      .set({
        ...(name !== undefined ? { name } : {}),
        ...(notes !== undefined ? { notes: notes ?? null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.workoutTemplates.id, id));
  }

  if (blocks) await replaceBlocks(id, blocks);

  const template = await readTemplate(id, user.id);
  return Response.json({ template });
}

/**
 * Archives rather than deletes.
 *
 * Sessions reference the template through `on delete set null`, so a hard
 * delete would not corrupt history, but it would lose the name on the template
 * list for no benefit. Archiving keeps the row addressable.
 */
export async function DELETE(req: Request, { params }: Params) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!Id.safeParse(id).success) return Response.json({ error: "Invalid id" }, { status: 400 });

  const updated = await db
    .update(schema.workoutTemplates)
    .set({ archived: true, updatedAt: new Date() })
    .where(and(eq(schema.workoutTemplates.id, id), eq(schema.workoutTemplates.userId, user.id)))
    .returning({ id: schema.workoutTemplates.id });

  if (updated.length === 0) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json({ ok: true });
}
