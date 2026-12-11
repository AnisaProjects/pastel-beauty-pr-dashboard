import { NextRequest, NextResponse } from "next/server";

import { createUser, listUsers, UserManagementError } from "@/lib/users";
import { authorizationErrorResponse, requireAdminUserId, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET/POST /api/users — admin-only user management (list, create).
export async function GET() {
  try {
    await requireAdminUserId();
  } catch (err) {
    const response = authorizationErrorResponse(err);
    if (response) return response;
    throw err;
  }
  const users = await listUsers();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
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

  try {
    const body = await req.json();
    if (body?.role !== "admin" && body?.role !== "team_member") {
      return NextResponse.json({ error: "Role must be admin or team_member." }, { status: 400 });
    }
    const user = await createUser({
      name: typeof body?.name === "string" ? body.name : "",
      email: typeof body?.email === "string" ? body.email : "",
      password: typeof body?.password === "string" ? body.password : "",
      role: body.role,
    });
    void logAudit({ action: AUDIT_ACTIONS.userCreate, module: "user", userId: actingUserId, userEmail: actorEmail, recordId: user.id, headers: req.headers, details: { id: user.id, changedFields: ["name", "email", "role"] } });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    if (err instanceof UserManagementError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("POST /api/users failed", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
