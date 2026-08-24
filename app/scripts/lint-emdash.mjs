/**
 * Bans the em dash across source, per the project hard rules.
 *
 * ESLint cannot express this well: em dashes land in comments, in user facing
 * copy, and in anything a model generates into the codebase. A grep over the
 * raw bytes is the only check that catches all three.
 *
 * Also bans the en dash, which is the character people reach for once the em
 * dash is blocked, and the horizontal bar.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.argv[2] ?? ".";
const SKIP = new Set(["node_modules", ".expo", ".next", "dist", "ios", "android", ".git", "drizzle"]);
const EXT = /\.(ts|tsx|js|jsx|mjs|json|md)$/;
const BANNED = [
  ["\u2014", "em dash"],
  ["\u2013", "en dash"],
  ["\u2015", "horizontal bar"],
];

const hits = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full);
      continue;
    }
    if (!EXT.test(entry)) continue;
    const lines = readFileSync(full, "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const [char, name] of BANNED) {
        const col = line.indexOf(char);
        if (col !== -1) hits.push({ file: relative(ROOT, full), line: i + 1, col: col + 1, name, text: line.trim() });
      }
    });
  }
}

walk(ROOT);

if (hits.length > 0) {
  console.error(`Found ${hits.length} banned dash character${hits.length === 1 ? "" : "s"}:\n`);
  for (const h of hits) {
    console.error(`  ${h.file}:${h.line}:${h.col}  ${h.name}`);
    console.error(`    ${h.text}\n`);
  }
  console.error("Use a comma, a colon, or a full stop. Rewrite the sentence if none of those fit.");
  process.exit(1);
}

console.log("No em dashes found.");
