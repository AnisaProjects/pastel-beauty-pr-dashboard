import { NextRequest, NextResponse } from "next/server";

import { deleteReport, getReport } from "@/lib/reports";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

function parseId(idStr: string): number | null {
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    await requirePermission("reports.read");
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }
  const { id: idStr } = await params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const report = await getReport(id);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ report });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("reports.delete");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const { id: idStr } = await params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const deleted = await deleteReport(id);
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 });
  void logAudit({ action: AUDIT_ACTIONS.reportDelete, module: "report", userId, userEmail, recordId: id, headers: req.headers, details: { id } });
  return NextResponse.json({ ok: true });
}
