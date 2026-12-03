import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Daily sales summary for the caller's business.
 * Returns total sales, count, tax, and per-product breakdown for a date range.
 */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const url = new URL(request.url);
  const dateFrom = url.searchParams.get("from") ? new Date(url.searchParams.get("from")!) : undefined;
  const dateTo = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : undefined;

  // Default to yesterday if no dates provided
  const endDate = dateTo ? new Date(dateTo) : new Date();
  endDate.setUTCHours(23, 59, 59, 999);
  const startDate = dateFrom ? new Date(dateFrom) : new Date(endDate);
  startDate.setUTCHours(0, 0, 0, 0);

  if (startDate > endDate) {
    return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  }

  const sales = await prisma.sale.findMany({
    where: {
      smeId: scope.smeId,
      soldAt: { gte: startDate, lte: endDate },
    },
    include: { items: { include: { product: true } } },
  });

  // Compute summaries
  let totalSales = 0;
  let totalTax = 0;
  let totalCount = 0;
  const productSales = new Map<string, { quantity: number; revenue: number }>();

  for (const sale of sales) {
    totalSales += sale.totalAmount ?? 0;
    // Approximate tax: if the sale has taxAmount, include it
    totalTax += sale.taxAmount ?? 0;
    totalCount += sale.items?.reduce((sum, i) => sum + (i.quantity ?? 0), 0) ?? 0;

    for (const item of sale.items ?? []) {
      const pid = item.productId;
      const existing = productSales.get(pid);
      if (existing) {
        existing.quantity += item.quantity ?? 0;
        existing.revenue += (item.lineTotal ?? 0);
      } else {
        productSales.set(pid, {
          quantity: item.quantity ?? 0,
          revenue: item.lineTotal ?? 0,
        });
      }
    }
  }

  const topProducts = Array.from(productSales.entries())
    .map(([pid, { quantity, revenue }]) => ({
      productId: pid,
      quantity,
      revenue: Math.round(revenue * 100) / 100,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  return NextResponse.json({
    period: {
      from: startDate.toISOString().slice(0, 10),
      to: endDate.toISOString().slice(0, 10),
    },
    totalSales: Math.round(totalSales * 100) / 100,
    totalTax: Math.round(totalTax * 100) / 100,
    totalItems: totalCount,
    averageTicket: totalCount ? Math.round((totalSales / totalCount) * 100) / 100 : 0,
    topProducts,
    saleCount: sales.length,
  });
}

/** End-of-day cash reconciliation report (admin only) */
export async function POST(request: Request) {
  const auth = await withAuth("ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("ADMIN");
  const { date } = await request.json();

  const targetDate = date ? new Date(date) : new Date();
  targetDate.setUTCHours(0, 0, 0, 0);
  const nextDay = new Date(targetDate);
  nextDay.setUTCDate(targetDate.getUTCDate() + 1);

  const sales = await prisma.sale.findMany({
    where: { smeId: scope.smeId, soldAt: { gte: targetDate, lt: nextDay } },
    include: { items: { include: { product: true } } },
  });

  const till = await prisma.till.findFirst({
    where: { smeId: scope.smeId, status: "closed" },
    orderBy: { closedAt: "desc" },
  });

  // Compute cash movements from till
  const cashIn = till?.cashIn ?? 0;
  const cashOut = till?.cashOut ?? 0;

  // Sales total
  const salesTotal = sales.reduce((sum, s) => sum + (s.totalAmount ?? 0), 0);

  // Payment method breakdown
  const paymentBreakdown = {};
  for (const sale of sales) {
    const pm = sale.paymentMethod;
    paymentBreakdown[pm] = (paymentBreakdown[pm] ?? 0) + (sale.totalAmount ?? 0);
  }

  // Low-stock items at end of day
  const lowStock = await prisma.product.findMany({
    where: { smeId: scope.smeId, isActive: true, stockQuantity: { lte: prisma.product.$expr.field("lowStockThreshold") } },
  });

  return NextResponse.json({
    date: targetDate.toISOString().slice(0, 10),
    sales: sales.length,
    salesTotal: Math.round(salesTotal * 100) / 100,
    cashIn,
    cashOut,
    netCash: Math.round((cashIn - cashOut) * 100) / 100,
    paymentBreakdown,
    lowStockItems: lowStock.length,
    lowStockDetails: lowStock.map((p) => ({
      name: p.name,
      sku: p.sku,
      stock: p.stockQuantity,
      threshold: p.lowStockThreshold,
    })),
  });
}