export const PERMISSIONS = [
  "pr.read",
  "pr.create",
  "pr.update",
  "pr.import",
  "pr.delete",
  "pr.restore",
  "pr.read_deleted",
  "pr.export",
  "reports.read",
  "reports.generate",
  "reports.delete",
  "catalog.read",
  "catalog.manage",
  "users.manage",
  "account.password.change",
  "audit.read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type PermissionRole = "admin" | "team_member";

const TEAM_MEMBER_PERMISSIONS: readonly Permission[] = [
  "pr.read",
  "pr.create",
  "pr.update",
  "pr.import",
  "pr.delete",
  "pr.restore",
  "pr.read_deleted",
  "pr.export",
  "reports.read",
  "reports.generate",
  "catalog.read",
  "account.password.change",
];

export const ROLE_PERMISSIONS: Readonly<Record<PermissionRole, readonly Permission[]>> = {
  team_member: TEAM_MEMBER_PERMISSIONS,
  admin: [...TEAM_MEMBER_PERMISSIONS, "reports.delete", "catalog.manage", "users.manage", "audit.read"],
};

export function roleHasPermission(role: string, permission: Permission): boolean {
  if (role === "member") role = "team_member";
  return (ROLE_PERMISSIONS[role as PermissionRole] ?? []).includes(permission);
}
