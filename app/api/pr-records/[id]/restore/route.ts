import { NextRequest, NextResponse } from "next/server";

import { restorePrRecord } from "@/lib/pr-records";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let userId: string;
  try {
    userId = (await requirePermission("pr.restore")).id;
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
  return NextResponse.json({ ok: true });
}
