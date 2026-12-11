import { NextRequest, NextResponse } from "next/server";

import { bulkCreatePrRecords } from "@/lib/pr-records";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { parsePrRecordInput, ValidationError } from "@/lib/validate";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// JSON import — replaces the legacy "Restore JSON" localStorage import.
// Accepts an array of records in the same shape the "Add/Edit" form submits.
export async function POST(req: NextRequest) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("pr.import");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }
  try {
    const body = await req.json();
    if (!Array.isArray(body)) {
      return NextResponse.json({ error: "Expected a JSON array of records." }, { status: 400 });
    }
    const inputs = body.map((r, i) => {
      try {
        return parsePrRecordInput(r);
      } catch (e) {
        throw new ValidationError(`Record ${i}: ${e instanceof Error ? e.message : "invalid"}`);
      }
    });
    const result = await bulkCreatePrRecords(inputs, userId);
    void logAudit({ action: AUDIT_ACTIONS.prBulkImport, module: "pr", userId, userEmail, headers: req.headers, details: { count: result.inserted } });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("POST /api/pr-records/bulk failed", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
