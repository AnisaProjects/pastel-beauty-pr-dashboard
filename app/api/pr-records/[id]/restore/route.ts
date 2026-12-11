import { NextRequest, NextResponse } from "next/server";

import { restorePrRecord } from "@/lib/pr-records";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("pr.restore");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const ok = await restorePrRecord(id, userId);
  if (!ok) return NextResponse.json({ error: "Not found or not deleted" }, { status: 404 });
  void logAudit({ action: AUDIT_ACTIONS.prRestore, module: "pr", userId, userEmail, recordId: id, headers: req.headers, details: { id } });
  return NextResponse.json({ ok: true });
}
