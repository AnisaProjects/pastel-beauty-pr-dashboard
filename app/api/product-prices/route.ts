import { NextRequest, NextResponse } from "next/server";

import { createProductPrice, listProductPrices, ProductPriceError } from "@/lib/product-prices";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin() {
  try {
    const user = await requirePermission("catalog.manage");
    return { userId: user.id, userEmail: user.email };
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return { response };
    throw error;
  }
}

export async function GET() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;
  return NextResponse.json({ prices: await listProductPrices() });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const price = await createProductPrice(
      {
        category: typeof body?.category === "string" ? body.category : "",
        shade: typeof body?.shade === "string" ? body.shade : "",
        productName: typeof body?.productName === "string" ? body.productName : "",
        unitPriceNpr: Number(body?.unitPriceNpr),
      },
      auth.userId,
    );
    void logAudit({ action: AUDIT_ACTIONS.productPriceCreate, module: "product_price", userId: auth.userId, userEmail: auth.userEmail, recordId: price.id, headers: req.headers, details: { id: price.id } });
    return NextResponse.json({ price }, { status: 201 });
  } catch (error) {
    if (error instanceof ProductPriceError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("POST /api/product-prices failed", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
