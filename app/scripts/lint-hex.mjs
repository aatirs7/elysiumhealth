/**
 * Bans literal hex colours outside the token file.
 *
 * The palette is a closed set. Once a component can name its own colour the
 * greyscale rule and the contrast tests stop meaning anything, because they
 * only ever see the tokens.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.argv[2] ?? ".";
const SKIP = new Set(["node_modules", ".expo", ".next", "dist", "ios", "android", ".git", "assets", "scripts"]);
const ALLOW = new Set([
  "src/theme/tokens.ts",
  // The theme contract test asserts that pure white and pure black are absent
  // and that the spec evergreen fails on dark, so it has to name those hexes.
  // Allowing the file is correct, not a loophole.
  "src/theme/__tests__/tokens.test.ts",
]);
const EXT = /\.(ts|tsx)$/;
const HEX = /#[0-9a-fA-F]{3,8}\b/g;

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
    const rel = relative(ROOT, full).split("\\").join("/");
    if (ALLOW.has(rel)) continue;
    readFileSync(full, "utf8").split("\n").forEach((line, i) => {
      for (const m of line.matchAll(HEX)) {
        hits.push({ file: rel, line: i + 1, value: m[0], text: line.trim() });
      }
    });
  }
}

walk(ROOT);

if (hits.length > 0) {
  console.error(`Found ${hits.length} literal hex colour${hits.length === 1 ? "" : "s"} outside the token file:\n`);
  for (const h of hits) {
    console.error(`  ${h.file}:${h.line}  ${h.value}`);
    console.error(`    ${h.text}\n`);
  }
  console.error("Add a token in src/theme/tokens.ts and use its name instead.");
  process.exit(1);
}

console.log("No stray hex colours found.");
