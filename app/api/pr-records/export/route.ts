import { NextRequest, NextResponse } from "next/server";

import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { csvDocument } from "@/lib/csv-format";
import { listPrRecords } from "@/lib/pr-records";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("pr.export");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const params = req.nextUrl.searchParams;
  const years = params.getAll("fy").slice(0, 20);
  const includeTest = params.get("includeTest") === "1";
  const search = (params.get("q") ?? "").trim().slice(0, 100).toLowerCase();
  const records = await listPrRecords();
  const filtered = records.filter((record) => {
    if (years.length && !years.includes(record.fy)) return false;
    if (!includeTest && record.isTest) return false;
    if (search && !`${record.name ?? ""} ${record.address ?? ""}`.toLowerCase().includes(search)) return false;
    return true;
  });
  const csv = csvDocument(
    ["date", "bsDate", "fy", "name", "address", "phone", "isTest", "totalQty", "sendNum", "isRepeat"],
    filtered.map((record) => [record.date, record.bsDate, record.fy, record.name, record.address, record.phone, record.isTest, record.totalQty, record.sendNum, record.isRepeat]),
  );
  void logAudit({
    action: AUDIT_ACTIONS.prExport,
    module: "pr",
    userId,
    userEmail,
    headers: req.headers,
    details: { count: filtered.length, fields: ["fiscalYear", "includeTest", "search"] },
  });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="pr_sends_filtered.csv"',
      "Cache-Control": "no-store",
    },
  });
}
