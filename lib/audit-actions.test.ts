import assert from "node:assert/strict";
import test from "node:test";

import { AUDIT_ACTION_NAMES, AUDIT_ACTIONS } from "./audit-actions";

test("audit action names are unique and use module.verb names", () => {
  assert.equal(new Set(AUDIT_ACTION_NAMES).size, AUDIT_ACTION_NAMES.length);
  assert.ok(AUDIT_ACTION_NAMES.every((name) => /^[a-z_]+\.[a-z_]+(?:\.[a-z_]+)?$/.test(name)));
  assert.ok(AUDIT_ACTION_NAMES.includes(AUDIT_ACTIONS.authLoginSuccess));
  assert.ok(AUDIT_ACTION_NAMES.includes(AUDIT_ACTIONS.auditExport));
});
