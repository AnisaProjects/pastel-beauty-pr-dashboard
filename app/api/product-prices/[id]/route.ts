import { NextRequest, NextResponse } from "next/server";

import { deleteProductPrice, ProductPriceError, updateProductPrice } from "@/lib/product-prices";
import { authorizationErrorResponse, requirePermission } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

function parseId(idText: string): number | null {
  const id = Number(idText);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  let updatedBy: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("catalog.manage");
    updatedBy = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const { id: idText } = await params;
  const id = parseId(idText);
  if (id === null) return NextResponse.json({ error: "Invalid product price id." }, { status: 400 });

  try {
    const body = await req.json();
    const price = await updateProductPrice(
      id,
      {
        productName: typeof body?.productName === "string" ? body.productName : "",
        unitPriceNpr: Number(body?.unitPriceNpr),
      },
      updatedBy,
    );
    const changedFields = ["productName", "unitPriceNpr"].filter((field) => Object.prototype.hasOwnProperty.call(body ?? {}, field));
    void logAudit({ action: AUDIT_ACTIONS.productPriceUpdate, module: "product_price", userId: updatedBy, userEmail, recordId: id, headers: req.headers, details: { changedFields } });
    return NextResponse.json({ price });
  } catch (error) {
    if (error instanceof ProductPriceError) {
      const status = error.message === "Product price not found." ? 404 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    console.error("PATCH /api/product-prices/[id] failed", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  let userId: string;
  let userEmail: string | null;
  try {
    const user = await requirePermission("catalog.manage");
    userId = user.id;
    userEmail = user.email;
  } catch (error) {
    const response = authorizationErrorResponse(error);
    if (response) return response;
    throw error;
  }
  const { id: idText } = await params;
  const id = parseId(idText);
  if (id === null) return NextResponse.json({ error: "Invalid product price id." }, { status: 400 });
  const deleted = await deleteProductPrice(id);
  if (!deleted) return NextResponse.json({ error: "Product price not found." }, { status: 404 });
  void logAudit({ action: AUDIT_ACTIONS.productPriceDelete, module: "product_price", userId, userEmail, recordId: id, headers: req.headers, details: { id } });
  return NextResponse.json({ ok: true });
}
