import { sql } from "drizzle-orm";
import { db } from "@/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unauthenticated on purpose. It reports whether the deploy can reach its
 * database, which is exactly what you need to know before you can sign in.
 * It returns no data, so there is nothing here worth protecting.
 */
export async function GET() {
  const started = Date.now();
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: "up", ms: Date.now() - started });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return Response.json({ ok: false, db: "down", error: message }, { status: 503 });
  }
}
