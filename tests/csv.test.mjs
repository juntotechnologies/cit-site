/** Tests for the CSV writer: quoting, line ends, the byte order mark and the formula guard. */
import assert from "node:assert/strict";
import test from "node:test";
import { toCsv } from "../src/lib/csv.js";

const BOM = "\uFEFF";

test("the file starts with a UTF-8 byte order mark, so Excel reads accents", () => {
  assert.ok(toCsv([["a"]]).startsWith(BOM));
});

test("lines end with CRLF, the last line too", () => {
  assert.equal(toCsv([["a", "b"], ["c", "d"]]), `${BOM}a,b\r\nc,d\r\n`);
});

test("a cell with a comma, a quote or a line break is quoted, and each quote doubles", () => {
  assert.equal(toCsv([["2,4-DINITRO", 'say "hi"', "two\nlines"]]), `${BOM}"2,4-DINITRO","say ""hi""","two\nlines"\r\n`);
});

test("a number is written as is", () => {
  assert.equal(toCsv([[182.17, 0]]), `${BOM}182.17,0\r\n`);
});

test("a text cell that starts like a formula gets a leading quote mark", () => {
  assert.equal(toCsv([["=SUM(A1)", "+1", "-x", "@me", "a=b"]]), `${BOM}'=SUM(A1),'+1,'-x,'@me,a=b\r\n`);
});

test("an empty cell stays empty", () => {
  assert.equal(toCsv([["", "x"]]), `${BOM},x\r\n`);
});
