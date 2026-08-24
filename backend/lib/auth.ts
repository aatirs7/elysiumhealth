import { createClerkClient, verifyToken } from "@clerk/backend";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export type AuthedUser = {
  id: string;
  clerkId: string;
  email: string;
};

function unauthorized(message: string): Response {
  return Response.json({ error: message }, { status: 401 });
}

/**
 * Every route opens with this, and with the two line guard:
 *
 *   const user = await requireUser(req);
 *   if (user instanceof Response) return user;
 *
 * Returning the Response rather than throwing keeps the failure path visible
 * in the handler instead of hidden behind a catch.
 *
 * The local users row is provisioned on first sight of a Clerk id, so there is
 * no separate signup call to keep in step with Clerk.
 */
export async function requireUser(req: Request): Promise<AuthedUser | Response> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    // Fail closed. A missing key must never read as a missing token.
    return Response.json({ error: "Auth is not configured" }, { status: 500 });
  }

  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return unauthorized("Missing bearer token");

  const token = header.slice("Bearer ".length).trim();
  if (token.split(".").length !== 3) return unauthorized("Malformed token");

  let clerkId: string;
  try {
    const claims = await verifyToken(token, { secretKey });
    if (!claims.sub) return unauthorized("Token has no subject");
    clerkId = claims.sub;
  } catch {
    return unauthorized("Invalid token");
  }

  const existing = await db.select().from(schema.users).where(eq(schema.users.clerkId, clerkId)).limit(1);
  if (existing.length > 0) {
    const row = existing[0];
    return { id: row.id, clerkId: row.clerkId, email: row.email };
  }

  const clerk = createClerkClient({ secretKey });
  const clerkUser = await clerk.users.getUser(clerkId);
  const email = clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) return unauthorized("Clerk user has no email address");

  // An account can exist from an earlier Clerk id, so link by email before
  // inserting. Inserting blind would trip the unique index on email.
  const byEmail = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (byEmail.length > 0) {
    const [linked] = await db
      .update(schema.users)
      .set({ clerkId, updatedAt: new Date() })
      .where(eq(schema.users.id, byEmail[0].id))
      .returning();
    return { id: linked.id, clerkId: linked.clerkId, email: linked.email };
  }

  const [created] = await db.insert(schema.users).values({ clerkId, email }).returning();
  return { id: created.id, clerkId: created.clerkId, email: created.email };
}
