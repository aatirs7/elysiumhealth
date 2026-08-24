import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Neon over HTTP. One round trip per statement, no connection to keep warm,
 * which is what serverless wants.
 *
 * Note for anything that has to be atomic: this driver has no interactive
 * transactions. db.transaction with a SELECT FOR UPDATE will not work. Write
 * multi step atomic work as a single CTE statement instead, which Postgres
 * executes atomically on its own. PR detection and template block replacement
 * both rely on this.
 */
const sql = neon(process.env.DATABASE_URL!);

export const db = drizzle(sql, { schema });
export { schema };
