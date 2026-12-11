import { NextRequest, NextResponse } from "next/server";

import { adminResetPassword, getUser, setUserActive, updateUserRole, UserManagementError } from "@/lib/users";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

// PATCH /api/users/:id — admin-only. Body may include any of:
//   { role: "admin" | "team_member" }  change role
//   { isActive: boolean }              activate/deactivate
//   { newPassword: string }            reset the user's password
// Applied in that order if more than one is present in a single call.
export async function PATCH(req: NextRequest, { params }: Params) {
  let actingUserId: string;
  let actorEmail: string | null;
  try {
    const actor = await requirePermission("users.manage");
    actingUserId = actor.id;
    actorEmail = actor.email;
  } catch (err) {
    const response = authorizationErrorResponse(err);
    if (response) return response;
    throw err;
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const hasRole = Object.prototype.hasOwnProperty.call(body ?? {}, "role");
    if (hasRole && body.role !== "admin" && body.role !== "team_member") {
      return NextResponse.json({ error: "Role must be admin or team_member." }, { status: 400 });
    }
    const hasIsActive = typeof body?.isActive === "boolean";
    const hasNewPassword = typeof body?.newPassword === "string" && body.newPassword;

    if (!hasRole && !hasIsActive && !hasNewPassword) {
      return NextResponse.json({ error: "No recognized fields in request body." }, { status: 400 });
    }

    if (hasRole) {
      await updateUserRole(id, body.role, actingUserId);
      void logAudit({ action: AUDIT_ACTIONS.userUpdate, module: "user", userId: actingUserId, userEmail: actorEmail, recordId: id, headers: req.headers, details: { changedFields: ["role"] } });
    }
    if (hasIsActive) {
      await setUserActive(id, body.isActive, actingUserId);
      void logAudit({ action: body.isActive ? AUDIT_ACTIONS.userReactivate : AUDIT_ACTIONS.userDeactivate, module: "user", userId: actingUserId, userEmail: actorEmail, recordId: id, headers: req.headers, details: { changedFields: ["isActive"] } });
    }
    if (hasNewPassword) {
      await adminResetPassword(id, body.newPassword);
      void logAudit({ action: AUDIT_ACTIONS.userPasswordReset, module: "user", userId: actingUserId, userEmail: actorEmail, recordId: id, headers: req.headers, details: { changedFields: ["password"] } });
    }

    const user = await getUser(id);
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
    return NextResponse.json({ user });
  } catch (err) {
    if (err instanceof UserManagementError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("PATCH /api/users/[id] failed", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
