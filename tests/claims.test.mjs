/** Tests that the public pages make no cGMP claim: the lab is not cGMP. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const ROOTS = ["src/pages", "src/components", "src/layouts", "data"];
const PUBLIC_FILE = /\.(astro|json|md)$/;

function filesUnder(dir) {
  return readdirSync(dir, { recursive: true }).map(String).filter((name) => PUBLIC_FILE.test(name)).map((name) => join(dir, name));
}

function claimsGmp(file) {
  return /\bc?GMP\b/.test(readFileSync(file, "utf8").replace(/non-GMP/g, ""));
}

test("no public page or data file claims cGMP", () => {
  const files = ROOTS.flatMap(filesUnder);
  assert.ok(files.length > 10);
  assert.deepEqual(files.filter(claimsGmp), []);
});
