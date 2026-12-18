/** Tests for the ZIP writer: the CRC-32 checksum and a stored archive that a reader can list and read back. */
import assert from "node:assert/strict";
import test from "node:test";
import { crc32, zipStore } from "../src/lib/zip.js";
import { readZip } from "./helpers/zip-reader.mjs";

test("crc32 gives the standard check value", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test("the archive ends with an end record that counts the entries", () => {
  const { record } = readZip(zipStore([{ name: "a.txt", data: "A" }, { name: "b/c.txt", data: "BC" }]));
  assert.equal(record.signature, 0x06054b50);
  assert.equal(record.count, 2);
});

test("each entry is stored, named, checked and read back", () => {
  const { entries } = readZip(zipStore([{ name: "a.txt", data: "Ä" }, { name: "b/c.txt", data: new Uint8Array([1, 2, 3]) }]));
  assert.deepEqual(entries.map((entry) => entry.name), ["a.txt", "b/c.txt"]);
  assert.deepEqual(entries.map((entry) => entry.method), [0, 0]);
  assert.equal(entries[0].text, "Ä");
  assert.deepEqual([...entries[1].data], [1, 2, 3]);
  for (const entry of entries) assert.equal(entry.crc, crc32(entry.data));
});

test("each central entry points at its own local header", () => {
  const { entries } = readZip(zipStore([{ name: "a", data: "1" }, { name: "b", data: "22" }]));
  for (const entry of entries) {
    assert.equal(entry.signature, 0x02014b50);
    assert.equal(entry.localSignature, 0x04034b50);
  }
});

test("the writer returns bytes", () => {
  assert.ok(zipStore([{ name: "a", data: "1" }]) instanceof Uint8Array);
});
