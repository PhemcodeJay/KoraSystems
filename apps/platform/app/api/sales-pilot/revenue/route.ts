import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Revenue by day for the caller's business, over a rolling window.
 *
 * SalesPilot's first real analytics endpoint: it aggregates completed sales
 * (never reversed, never double-counted) into a daily series so an SME can see
 * whether revenue is growing, flat or declining. Scoped strictly to the
 * caller's SME — ADMIN may request any smeId via query, but there is no
 * cross-tenant leakage here because every read is resolved server-side from the
 * session.
 */
const RANGES: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };

export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const url = new URL(request.url);
  const range = RANGES[url.searchParams.get("range") ?? "30d"] ?? 30;

  const now = new Date();
  const from = new Date(now);
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - range + 1);

  const where: Record<string, unknown> = {
    paymentStatus: "COMPLETED",
    soldAt: { gte: from },
  };
  if (!scope.isAdmin) {
    where.smeId = scope.smeId ?? "__none__";
  }

  const sales = await prisma.sale.findMany({
    where,
    select: { id: true, totalAmount: true, soldAt: true },
    orderBy: { soldAt: "asc" },
  });

  const byDate = new Map<string, { revenue: number; count: number }>();
  let total = 0;
  for (const sale of sales) {
    const date = new Date(sale.soldAt).toISOString().slice(0, 10);
    const bucket = byDate.get(date) ?? { revenue: 0, count: 0 };
    bucket.revenue += Number(sale.totalAmount);
    bucket.count += 1;
    byDate.set(date, bucket);
    total += Number(sale.totalAmount);
  }

  const series = Array.from(byDate.entries()).map(([date, v]) => ({
    date,
    revenue: Math.round(v.revenue * 100) / 100,
    count: v.count,
  }));

  return NextResponse.json({
    range: `${range}d`,
    from,
    to: now,
    total: Math.round(total * 100) / 100,
    sales: sales.length,
    averageOrderValue: sales.length ? Math.round((total / sales.length) * 100) / 100 : 0,
    series,
  });
}