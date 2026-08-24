import { and, asc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { EQUIPMENT, MOVEMENT_PATTERNS, TRACKING_TYPES } from "@/db/schema/train";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The movement library.
 *
 * With no filters this returns every row. That is deliberate: the library is
 * around 280 movements and roughly 60KB, and the app caches it locally
 * forever, so one dump beats paginating a list that changes a few times a
 * year. `updatedSince` exists so the client can ask for just the delta.
 *
 * Seeded rows have a null user_id and belong to everyone. Custom rows belong
 * to their creator, so the filter is "seeded or mine", never a bare table scan.
 */
const Query = z.object({
  q: z.string().trim().min(1).max(80).optional(),
  muscle: z.string().trim().min(1).max(40).optional(),
  pattern: z.enum(MOVEMENT_PATTERNS).optional(),
  equipment: z.enum(EQUIPMENT).optional(),
  updatedSince: z.string().datetime().optional(),
  includeArchived: z.enum(["0", "1"]).optional(),
});

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const url = new URL(req.url);
  const parsed = Query.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return Response.json({ error: "Invalid query", detail: parsed.error.issues }, { status: 400 });
  }

  const { q, muscle, pattern, equipment, updatedSince, includeArchived } = parsed.data;

  const filters = [or(isNull(schema.exercises.userId), eq(schema.exercises.userId, user.id))];

  if (includeArchived !== "1") filters.push(eq(schema.exercises.archived, false));
  if (pattern) filters.push(eq(schema.exercises.movementPattern, pattern));
  if (equipment) filters.push(eq(schema.exercises.equipment, equipment));
  if (updatedSince) filters.push(sql`${schema.exercises.updatedAt} > ${new Date(updatedSince)}`);

  // Matches the primary muscle or any secondary, so "hamstrings" finds both
  // Romanian deadlifts and the movements that merely involve them.
  if (muscle) {
    filters.push(
      or(eq(schema.exercises.primaryMuscle, muscle), sql`${schema.exercises.secondaryMuscles} @> ARRAY[${muscle}]::text[]`)!,
    );
  }

  if (q) filters.push(ilike(schema.exercises.name, `%${q}%`));

  const rows = await db
    .select()
    .from(schema.exercises)
    .where(and(...filters))
    .orderBy(asc(schema.exercises.name));

  return Response.json({
    exercises: rows,
    count: rows.length,
    // Lets the client ask for a delta next time without tracking clocks itself.
    syncedAt: new Date().toISOString(),
  });
}

const CreateBody = z.object({
  name: z.string().trim().min(2).max(80),
  primaryMuscle: z.string().trim().min(2).max(40),
  secondaryMuscles: z.array(z.string().trim().min(2).max(40)).max(6).default([]),
  equipment: z.enum(EQUIPMENT),
  movementPattern: z.enum(MOVEMENT_PATTERNS),
  isUnilateral: z.boolean().default(false),
  trackingType: z.enum(TRACKING_TYPES).default("weight_reps"),
});

/** Creates a custom movement, owned by the caller. */
export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const raw = await req.json().catch(() => null);
  const parsed = CreateBody.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", detail: parsed.error.issues }, { status: 400 });
  }

  const body = parsed.data;

  // Custom slugs are namespaced so a user movement can never collide with a
  // seeded one, which would silently overwrite library data on the next seed.
  const base = body.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `custom-${user.id.slice(0, 8)}-${base}`.slice(0, 90);

  const existing = await db.select().from(schema.exercises).where(inArray(schema.exercises.slug, [slug])).limit(1);
  if (existing.length > 0) {
    return Response.json({ error: "You already have a movement with that name" }, { status: 409 });
  }

  const [created] = await db
    .insert(schema.exercises)
    .values({ ...body, slug, userId: user.id, isCustom: true })
    .returning();

  return Response.json({ exercise: created }, { status: 201 });
}
