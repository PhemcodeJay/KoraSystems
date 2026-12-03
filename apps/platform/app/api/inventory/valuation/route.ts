import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/** Inventory valuation as of a given date for the caller's business. */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const { date } = new URL(request.url).searchParams;

  const targetDate = date ? new Date(date) : new Date();
  targetDate.setUTCHours(0, 0, 0, 0);

  const products = await prisma.product.findMany({
    where: { smeId: scope.smeId, isActive: true },
    select: {
      id: true,
      name: true,
      sku: true,
      costPrice: true,
      price: true,
      stockQuantity: true,
    },
  });

  const valuation = products.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    costPrice: p.costPrice,
    sellingPrice: p.price,
    stockQuantity: p.stockQuantity,
    totalCost: p.costPrice ? Math.round(p.costPrice * p.stockQuantity * 100) / 100 : 0,
    totalValue: Math.round(p.price * p.stockQuantity * 100) / 100,
  }));

  const totalCost = valuation.reduce((sum, v) => sum + v.totalCost, 0);
  const totalValue = valuation.reduce((sum, v) => sum + v.totalValue, 0);

  return NextResponse.json({
    date: targetDate.toISOString().slice(0, 10),
    products: valuation,
    totalCost: Math.round(totalCost * 100) / 100,
    totalValue: Math.round(totalValue * 100) / 100,
    margin: totalCost > 0 ? Math.round(((totalValue - totalCost) / totalCost) * 1000) / 10 : 0,
  });
}