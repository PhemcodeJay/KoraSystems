import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Stock movement history for the caller's business.
 * Returns a list of stock adjustment events with product, quantity, type, and timestamp.
 */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const { productId } = new URL(request.url).searchParams;

  const where = scope.isAdmin
    ? {} // admin sees all
    : { smeId: scope.smeId ?? "" };

  if (productId && productId !== "__all__") {
    where.productId = productId;
  }

  const movements = await prisma.stockAdjustment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      productId: true,
      adjustmentType: true,
      quantity: true,
      reason: true,
      createdAt: true,
    },
  });

  // Enrich with product name
  const productIds = [...new Set(movements.map((m) => m.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true, sku: true },
  });
  const productMap = new Map(products.map((p) => [p.id, { name: p.name, sku: p.sku }]));

  const enriched = movements.map((m) => ({
    ...m,
    productName: productMap.get(m.productId)?.name ?? "Unknown",
    productSku: productMap.get(m.productId)?.sku ?? "",
  }));

  return NextResponse.json(enriched);
}

/** POST /api/inventory/movement — log a stock movement (admin only) */
export async function POST(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const { productId, adjustmentType, quantity, reason } = await request.json();

  if (!productId || !adjustmentType || !quantity) {
    return NextResponse.json({ error: "productId, adjustmentType, and quantity required." }, { status: 400 });
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  if (!scope.isAdmin && product.smeId !== scope.smeId) {
    return NextResponse.json({ error: "Not your product." }, { status: 403 });
  }

  // Log the adjustment (create a StockAdjustment record — already exists)
  const adjustment = await prisma.stockAdjustment.create({
    data: {
      productId,
      adjustmentType,
      quantity: Number(quantity),
      reason: reason ?? "Stock movement",
      userId: scope.user.id,
    },
  });

  // Also update the product stock quantity
  const delta = adjustmentType === "in" ? Number(quantity) : -Number(quantity);
  await prisma.product.update({
    where: { id: productId },
    data: { stockQuantity: { increment: delta } },
  });

  return NextResponse.json({ ok: true, adjustment });
}