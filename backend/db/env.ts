/**
 * Loads .env.local for CLI tools only: drizzle-kit and the seed script.
 *
 * db/client.ts must never import this. Next loads .env.local itself, and
 * pulling dotenv into the serverless bundle costs a dependency for nothing.
 */
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
}
