import assert from "node:assert/strict";
import test from "node:test";

import { logAudit, type AuditDetails } from "./audit";

test("logAudit keeps only permitted details and defensively extracts request metadata", async () => {
  let saved: Record<string, unknown> | undefined;
  await logAudit({
    userId: "user-1",
    userEmail: "admin@example.com",
    action: "pr.update",
    module: "pr",
    recordId: 12,
    headers: new Headers({ "x-forwarded-for": "203.0.113.4, 10.0.0.1", "user-agent": "test-agent" }),
    details: {
      changedFields: ["sentDate", "phone"],
      count: 2,
      counts: { records: 2 },
      id: "12",
      // Deliberately outside the supported shape; sensitive values are discarded.
      password: "secret",
      address: "private address",
    } as unknown as AuditDetails,
  }, async (row) => { saved = row as unknown as Record<string, unknown>; });

  assert.equal(saved?.ip, "203.0.113.4");
  assert.equal(saved?.userAgent, "test-agent");
  assert.deepEqual(saved?.details, { id: "12", count: 2, counts: { records: 2 }, changedFields: ["sentDate", "phone"] });
  assert.ok(Buffer.byteLength(JSON.stringify(saved?.details), "utf8") <= 2_048);
});

test("logAudit reports writer errors and never throws to its caller", async () => {
  const originalError = console.error;
  const reported: unknown[][] = [];
  console.error = (...args: unknown[]) => { reported.push(args); };
  try {
    await assert.doesNotReject(() => logAudit({ action: "login.failed", module: "auth" }, async () => {
      throw new Error("database unavailable");
    }));
  } finally {
    console.error = originalError;
  }
  assert.equal(reported.length, 1);
  assert.match(String(reported[0][0]), /Audit log write failed/);
});

test("logAudit drops malformed client IP values", async () => {
  let saved: Record<string, unknown> | undefined;
  await logAudit({ action: "login.failed", module: "auth", headers: new Headers({ "x-forwarded-for": "999.999.999.999" }) }, async (row) => {
    saved = row as unknown as Record<string, unknown>;
  });
  assert.equal(saved?.ip, null);
});
