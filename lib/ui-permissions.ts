import { roleHasPermission, type Permission } from "@/lib/permissions";

/** Check UI availability using the same role-to-permission map as server authorization. */
export function canUse(role: string, permission: Permission): boolean {
  return roleHasPermission(role, permission);
}
