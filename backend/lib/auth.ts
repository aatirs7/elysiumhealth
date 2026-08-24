import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export type AuthedUser = {
  id: string;
  clerkId: string;
  email: string;
};

/**
 * Auth for a single user app.
 *
 * There is one person using this, on their own phone, and the app is never
 * going on the public App Store. A full identity provider bought nothing here
 * except a sign in screen that could fail, so this is a shared secret instead.
 * The phone holds the secret, the phone is locked behind a PIN, and the PIN
 * never leaves the device because there is no account to authenticate against.
 *
 * The honest tradeoff: the secret ships inside the JS bundle, so anyone who
 * extracts the IPA can read it. That is acceptable for a personal tool with no
 * public distribution, and it is why the secret can be rotated by changing one
 * environment variable on both sides. If this ever becomes multi user, this
 * file is the thing to replace first.
 */

const OWNER_EMAIL = "owner@elysiumhealth.local";
const OWNER_KEY = "owner";

function unauthorized(message: string): Response {
  return Response.json({ error: message }, { status: 401 });
}

/** Constant time, and length safe. timingSafeEqual throws on a length mismatch. */
function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Every route opens with this, and with the two line guard:
 *
 *   const user = await requireUser(req);
 *   if (user instanceof Response) return user;
 *
 * Returning the Response rather than throwing keeps the failure path visible
 * in the handler instead of hidden behind a catch.
 */
export async function requireUser(req: Request): Promise<AuthedUser | Response> {
  const expected = process.env.API_SECRET;
  if (!expected) {
    // Fail closed. A missing secret must never read as a missing token, and it
    // must never fall through to allowing the request.
    return Response.json({ error: "Auth is not configured" }, { status: 500 });
  }

  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return unauthorized("Missing bearer token");

  const provided = header.slice("Bearer ".length).trim();
  if (!secretMatches(provided, expected)) return unauthorized("Invalid token");

  return getOwner();
}

/**
 * The single owner row, created on first authenticated request.
 *
 * Every table still carries user_id and every query still filters on it. That
 * costs nothing today and means going multi user later is a change to this
 * function rather than a migration across every table.
 */
async function getOwner(): Promise<AuthedUser> {
  const existing = await db.select().from(schema.users).where(eq(schema.users.clerkId, OWNER_KEY)).limit(1);
  if (existing.length > 0) {
    const row = existing[0];
    return { id: row.id, clerkId: row.clerkId, email: row.email };
  }

  const [created] = await db
    .insert(schema.users)
    .values({ clerkId: OWNER_KEY, email: OWNER_EMAIL })
    .onConflictDoNothing()
    .returning();

  if (created) return { id: created.id, clerkId: created.clerkId, email: created.email };

  // Lost a race with a concurrent first request. Read it back.
  const [row] = await db.select().from(schema.users).where(eq(schema.users.clerkId, OWNER_KEY)).limit(1);
  return { id: row.id, clerkId: row.clerkId, email: row.email };
}
