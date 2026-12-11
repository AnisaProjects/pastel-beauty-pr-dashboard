import assert from "node:assert/strict";
import test from "node:test";

import { buildAuditFilters, buildAuditWhere } from "./audit-query";

test("audit filters accept supported values and clamp pagination", () => {
  const filters = buildAuditFilters(new URLSearchParams("from=2026-12-01&to=2026-12-31&user=admin%40example.com&action=pr.update&module=pr&page=2000000"));
  assert.deepEqual(filters, {
    from: "2026-12-01",
    to: "2026-12-31",
    user: "admin@example.com",
    action: "pr.update",
    module: "pr",
    page: 1_000_000,
  });
  assert.ok(buildAuditWhere(filters));
});

test("audit filters discard invalid dates, action and module values", () => {
  const filters = buildAuditFilters(new URLSearchParams("from=2026-99-99&action=unlisted.action&module=users&page=-3"));
  assert.equal(filters.from, "");
  assert.equal(filters.action, "");
  assert.equal(filters.module, "");
  assert.equal(filters.page, 1);
  assert.equal(buildAuditWhere(filters), undefined);
});
