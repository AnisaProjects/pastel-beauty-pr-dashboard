import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_PERMISSIONS, roleHasPermission } from "./permissions";
import { ForbiddenError, getCurrentUser, requireCurrentUserPermission, UnauthorizedError } from "./session";

test("team members receive all operational permissions and no admin permissions", () => {
  const adminOnly = ["reports.delete", "catalog.manage", "users.manage", "audit.read"] as const;
  for (const permission of PERMISSIONS) {
    assert.equal(roleHasPermission("team_member", permission), !adminOnly.includes(permission as typeof adminOnly[number]));
  }
});

test("admins receive team member permissions plus admin-only permissions", () => {
  for (const permission of PERMISSIONS) assert.equal(roleHasPermission("admin", permission), true);
  assert.deepEqual(ROLE_PERMISSIONS.admin.slice(-4), ["reports.delete", "catalog.manage", "users.manage", "audit.read"]);
});

test("legacy member aliases team_member while unknown roles receive nothing", () => {
  for (const permission of PERMISSIONS) {
    assert.equal(roleHasPermission("member", permission), roleHasPermission("team_member", permission));
    assert.equal(roleHasPermission("future_role", permission), false);
  }
});


test("current user lookup rejects missing and inactive users", async () => {
  await assert.rejects(() => getCurrentUser("missing", async () => null), UnauthorizedError);
  await assert.rejects(
    () => getCurrentUser("inactive", async () => ({ id: "inactive", name: "Inactive", email: "inactive@example.com", role: "admin", isActive: false })),
    UnauthorizedError,
  );
});

test("current user lookup maps the legacy member role to team_member", async () => {
  const user = await getCurrentUser("member", async () => ({
    id: "member",
    name: "Member",
    email: "member@example.com",
    role: "member",
    isActive: true,
  }));
  assert.equal(user.role, "team_member");
  assert.equal(roleHasPermission(user.role, "pr.read"), true);
});

test("current user lookup denies permissions for unknown roles", async () => {
  await assert.rejects(
    () => requireCurrentUserPermission("future", "pr.read", async () => ({
      id: "future",
      name: "Future",
      email: "future@example.com",
      role: "future_role",
      isActive: true,
    })),
    ForbiddenError,
  );
});

test("audit.read is denied to team members by the permission guard", async () => {
  await assert.rejects(
    () => requireCurrentUserPermission("member", "audit.read", async () => ({
      id: "member",
      name: "Member",
      email: "member@example.com",
      role: "team_member",
      isActive: true,
    })),
    ForbiddenError,
  );
});
