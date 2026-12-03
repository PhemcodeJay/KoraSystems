import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * SalesPilot Dashboard - comprehensive business intelligence summary.
 *
 * Provides the key metrics a business owner needs at a glance:
 * - Revenue, gross profit, net profit estimates
 * - Transaction counts and average value
 * - Best/worst performing products
 * - Inventory health and stock-out warnings
 * - Revenue comparisons and business performance indicators
 */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const url = new URL(request.url);
  const range = url.searchParams.get("range") ?? "30d";

  const now = new Date();
  const periodDays = { "7d": 7, "30d": 30, "90d": 90 }[range] || 30;
  const from = new Date(now);
  from.setUTCDate(from.getUTCDate() - periodDays + 1);
  from.setUTCHours(0, 0, 0, 0);
  // 1. Sales data for the period
  const where = scope.isAdmin ? {} : { smeId: scope.smeId, paymentStatus: "COMPLETED", soldAt: { gte: from } };
  const sales = await prisma.sale.findMany({
    where,
    select: {
      id: true,
      totalAmount: true,
      taxAmount: true,
      platformFee: true,
      paymentMethod: true,
      soldAt: true,
      items: { include: { product: { select: { name: true, costPrice: true, price: true } } } },
    },
    orderBy: { soldAt: "asc" },
  });

  // 2. Compute revenue & totals
  let totalRevenue = 0;
  let totalTax = 0;
  let totalPlatformFee = 0;
  for (const s of sales) {
    totalRevenue += Number(s.totalAmount ?? 0);
    totalTax += Number(s.taxAmount ?? 0);
    totalPlatformFee += Number(s.platformFee ?? 0);
  }

  // 3. Gross profit = revenue - COGS
  let totalCOGS = 0;
  for (const s of sales) {
    for (const item of s.items ?? []) {
      const product = item.product ?? {};
      const cost = Number(product.costPrice ?? 0);
      const qty = Number(item.quantity ?? 0);
      totalCOGS += cost * qty;
    }
  }
  const grossProfit = totalRevenue - totalCOGS;
  const netProfit = grossProfit - totalTax - totalPlatformFee;

  // 4. Average transaction value
  const avgTransactionValue = totalTransactions ? Math.round((totalRevenue / totalTransactions) * 100) / 100 : 0;

  // 5. Best and worst performing products
  const productRevenue = new Map<string, { name: string; revenue: number; units: number }>();
  for (const s of sales) {
    for (const item of s.items ?? []) {
      const pid = item.productId;
      const existing = productRevenue.get(pid);
      if (existing) {
        existing.revenue += Number(item.lineTotal ?? 0);
        existing.units += Number(item.quantity ?? 0);
      } else {
        const product = item.product ?? {};
        productRevenue.set(pid, {
          name: product.name ?? "Unknown",
          revenue: Number(item.lineTotal ?? 0),
          units: Number(item.quantity ?? 0),
        });
      }
    }
  });

  const bestProduct = productRevenue.size
    ? Array.from(productRevenue.values()).sort((a, b) => b.revenue - a.revenue)[0]
    : null;
  const worstProduct = productRevenue.size
    ? Array.from(productRevenue.values()).sort((a, b) => a.revenue - b.revenue)[0]
    : null;

  // 6. Inventory health - low stock items
  const lowStockItems = await prisma.product.findMany({
    where: { smeId: scope.smeId, isActive: true },
    orderBy: { stockQuantity: "asc" },
    take: 10,
    select: { id: true, name: true, sku: true, stockQuantity: true, lowStockThreshold: true },
  });
  const lowStockCount = lowStockItems.filter((p) => p.stockQuantity <= p.lowStockThreshold).length;

  // 7. Revenue comparison vs previous period
  const prevFrom = new Date(from);
  prevFrom.setUTCDate(from.getUTCDate() - (range === "90d" ? 90 : range === "7d" ? 7 : 30));
  const prevTo = new Date(from);
  prevTo.setUTCDate(prevTo.getUTCDate() - 1);

  const prevWhere = scope.isAdmin ? {} : { smeId: scope.smeId, paymentStatus: "COMPLETED", soldAt: { gte: prevFrom, lte: prevTo } };
  const prevSales = await prisma.sale.findMany({
    where: prevWhere,
    select: { totalAmount: true },
  });

  const prevRevenue = prevSales.reduce((sum, s) => sum + Number(s.totalAmount ?? 0), 0);
  const currentRevenue = totalRevenue;
  const revenueGrowth = prevRevenue
    ? Math.round(((currentRevenue - prevRevenue) / prevRevenue) * 1000) / 100
    : null;

  // 8. Business performance indicators
  const totalProducts = await prisma.product.count({ where: { smeId: scope.smeId, isActive: true } });
  const totalCustomers = await prisma.customer.count({ where: { userId: { not: null } } });

  return NextResponse.json({
    range,
    period: { from: from.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) },

    // Revenue summary
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalTax: Math.round(totalTax * 100) / 100,
    totalPlatformFee: Math.round(totalPlatformFee * 100) / 100,
    grossProfit: Math.round(grossProfit * 100) / 100,
    netProfit: Math.round(netProfit * 100) / 100,

    // Transaction metrics
    totalTransactions: totalTransactions,
    averageTransactionValue: avgTransactionValue,

    // Product performance
    bestProduct: bestProduct ? { name: bestProduct.name, revenue: Math.round(bestProduct.revenue * 100) / 100, units: bestProduct.units } : null,
    worstProduct: worstProduct ? { name: worstProduct.name, revenue: Math.round(worstProduct.revenue * 100) / 100, units: worstProduct.units } : null,

    // Inventory health
    lowStockCount,
    lowStockItems: lowStockItems.map((p) => ({
      name: p.name,
      sku: p.sku,
      stock: p.stockQuantity,
      threshold: p.lowStockThreshold,
    })),

    // Revenue comparison
    revenueGrowth, // null | percentage

    // Business indicators
    totalProducts,
    totalCustomers,

    // Top products detail
    topProducts: Array.from(productRevenue.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((p) => ({ name: p.name, revenue: Math.round(p.revenue * 100) / 100, units: p.units })),
  });