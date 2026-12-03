import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Calculate tax for a sale based on product tax rates.
 * In a full implementation this would read product-level tax categories.
 * For now we use a flat rate configured per SME or use a default.
 */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const { saleId } = new URL(request.url).pathname.split("/").filter(Boolean);

  if (!saleId) {
    return NextResponse.json({ error: "saleId required." }, { status: 400 });
  }

  const sale = await prisma.sale.findUnique({ where: { id: saleId }, include: { items: { include: { product: true } } } });
  if (!sale) return NextResponse.json({ error: "Sale not found." }, { status: 404 });

  // Default flat tax rate: 0 (no tax) — in production this would be read from
  // SME configuration or a global tax table.  Here we compute 0 for demo.
  const taxRate = 0; // TODO: read from SME config or tax table
  const taxableTotal = sale.totalAmount; // in a real system, exclude platformFee etc.
  const taxAmount = Math.round(taxableTotal * taxRate * 100) / 100;

  return NextResponse.json({
    saleId,
    taxRate,
    taxableTotal,
    taxAmount,
    totalWithTax: Math.round((taxableTotal + taxAmount) * 100) / 100,
  });
}

/** POST /api/sales/{id}/tax — apply tax to a sale (admin only) */
export async function POST(request: Request) {
  const auth = await withAuth("ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("ADMIN");
  const { saleId, taxAmount } = await request.json();

  if (!saleId || typeof taxAmount !== "number" || taxAmount < 0) {
    return NextResponse.json({ error: "saleId and non-negative taxAmount required." }, { status: 400 });
  }

  const sale = await prisma.sale.findUnique({ where: { id: saleId } });
  if (!sale) return NextResponse.json({ error: "Sale not found." }, { status: 404 });
  if (!scope.isAdmin) return NextResponse.json({ error: "Admin only." }, { status: 403 });

  try {
    const updated = await prisma.sale.update({
      where: { id: saleId },
      data: { taxAmount },
      select: { id: true, taxAmount: true, totalAmount: true },
    });

    // Also post a ledger entry for the tax (goes to REVENUE or a Tax asset account)
    // For now we just record it on the sale; a full implementation would post
    // ledger entries: debit SME_WALLET, credit TAX_RECEIVABLE or REVENUE.
    return NextResponse.json({ ok: true, sale: { id: updated.id, taxAmount: updated.taxAmount, totalAmount: updated.totalAmount } });
  } catch (error) {
    console.error("Sale tax error:", error);
    return NextResponse.json({ error: "Failed to apply tax." }, { status: 500 });
  }
}