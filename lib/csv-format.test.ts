import assert from "node:assert/strict";
import test from "node:test";

import { csvCell, csvDocument } from "./csv-format";

test("CSV cells quote and escape embedded quotes", () => {
  assert.equal(csvCell('She said "hello", today'), '"She said ""hello"", today"');
});

test("CSV cells neutralize formula prefixes before quoting", () => {
  for (const value of ["=1+1", "+SUM(A1:A2)", "-2+3", "@cmd", "\t=1+1"]) {
    assert.equal(csvCell(value).startsWith('"\''), true);
  }
  assert.equal(csvDocument(["value"], [["=1+1"]]), '"value"\r\n"\'=1+1"');
});
