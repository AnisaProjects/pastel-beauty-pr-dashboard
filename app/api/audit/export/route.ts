import { NextRequest } from "next/server";

import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { buildAuditFilters, getAuditExportRows } from "@/lib/audit-query";
import { csvDocument } from "@/lib/csv-format";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("audit.read");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const filters = buildAuditFilters(req.nextUrl.searchParams);
  const rows = await getAuditExportRows(filters);
  const csv = csvDocument(
    ["time", "user_email", "action", "module", "record_id", "ip"],
    rows.map((row) => [row.createdAt.toISOString(), row.userEmail, row.action, row.module, row.recordId, row.ip]),
  );
  void logAudit({
    action: AUDIT_ACTIONS.auditExport,
    module: "audit",
    userId,
    userEmail,
    headers: req.headers,
    details: {
      count: rows.length,
      fields: [
        ...(filters.from ? ["from"] : []),
        ...(filters.to ? ["to"] : []),
        ...(filters.user ? ["user"] : []),
        ...(filters.action ? ["action"] : []),
        ...(filters.module ? ["module"] : []),
      ],
    },
  });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="audit-log.csv"',
      "Cache-Control": "no-store",
    },
  });
}
