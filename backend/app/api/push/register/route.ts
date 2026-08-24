import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  token: z.string().min(10).max(255),
  platform: z.literal("ios").default("ios"),
  deviceName: z.string().max(120).nullish(),
});

/**
 * Registers this install's Expo push token.
 *
 * The token is the natural key, so this upserts on it. Reinstalling issues a
 * new token and leaves the old one behind, which is fine: a send against a
 * dead token comes back as a DeviceNotRegistered receipt and that is when it
 * gets pruned, not here. Guessing at liveness on registration would delete
 * tokens that are merely idle.
 *
 * lastSeenAt advances on every call so the app can register on each launch
 * without creating duplicates.
 */
export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", detail: parsed.error.issues }, { status: 400 });
  }

  const { token, platform, deviceName } = parsed.data;

  const [row] = await db
    .insert(schema.pushTokens)
    .values({ userId: user.id, token, platform, deviceName: deviceName ?? null })
    .onConflictDoUpdate({
      target: schema.pushTokens.token,
      set: { userId: user.id, deviceName: deviceName ?? null, lastSeenAt: new Date() },
    })
    .returning();

  return Response.json({ registered: { id: row.id, lastSeenAt: row.lastSeenAt } });
}

/**
 * Unregisters a token, for sign out on this device.
 */
export async function DELETE(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  const raw = await req.json().catch(() => null);
  const token = typeof raw?.token === "string" ? raw.token : null;
  if (!token) return Response.json({ error: "Missing token" }, { status: 400 });

  await db
    .delete(schema.pushTokens)
    .where(and(eq(schema.pushTokens.userId, user.id), eq(schema.pushTokens.token, token)));

  return Response.json({ ok: true });
}
