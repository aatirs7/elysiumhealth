import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the signed in user, provisioning the local row on first call.
 * The app hits this once after sign in so the rest of the session can assume
 * a users row exists.
 */
export async function GET(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;

  return Response.json({ user });
}
