import { NextResponse } from "next/server";
import { prisma } from "@kora/database";

/**
 * GET /api/ledger/reconcile
 *
 * Returns a summary of all ledger postings for the current period,
 * grouped by type, with per-account net balances to help operators verify
 * double-entry correctness before going live.
 *
 * Response:
 * {
 *   period: string,
 *   postings: { type: string; count: number; totalAmount: number }[],
 *   balances: { accountCode: string; debit: number; credit: number; balance: number }[],
 * }
 */
export async function GET() {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const transactions = await prisma.transaction.findMany({
      where: {
        createdAt: { gte: thirtyDaysAgo },
      },
      orderBy: { createdAt: "desc" },
    });

    // Group by type (e.g., "sale", "refund", "adjustment")
    const grouped = transactions.reduce<{
      postings: Record<string, number>;
      totalAmount: number;
      totalAmountByType: Record<string, number>;
    }>(
      (acc, t) => {
        const type = t.type;
        acc.postings[type] = (acc.postings[type] ?? 0) + 1;
        acc.totalAmountByType[type] =
          (acc.totalAmountByType[type] ?? 0) + Number(t.amount);
        acc.totalAmount += Number(t.amount);
        return acc;
      },
      { postings: {}, totalAmount: 0, totalAmountByType: {} }
    );

    const postingsSummary = Object.entries(grouped.totalAmountByType).map(
      ([type, total]) => ({
        type,
        count: grouped.postings[type] ?? 0,
        totalAmount: total,
      })
    );

    // Net balance per account code from ledger entries in the period
    const entries = await prisma.ledgerEntry.findMany({
      where: {
        transaction: { createdAt: { gte: thirtyDaysAgo } },
      },
      select: { accountCode: true, direction: true, amount: true },
    });

    const byAccount = new Map<string, { debit: number; credit: number }>();
    for (const e of entries) {
      const cur = byAccount.get(e.accountCode) ?? { debit: 0, credit: 0 };
      const amt = Number(e.amount);
      if (e.direction === "DEBIT") cur.debit += amt;
      else cur.credit += amt;
      byAccount.set(e.accountCode, cur);
    }

    const balances = Array.from(byAccount.entries()).map(
      ([accountCode, v]) => ({
        accountCode,
        debit: v.debit,
        credit: v.credit,
        balance: v.debit - v.credit,
      })
    );

    return NextResponse.json({
      period: "last-30-days",
      postings: postingsSummary,
      balances,
    });
  } catch (err) {
    console.error("Ledger reconcile error:", err);
    return NextResponse.json(
      { error: "Failed to retrieve ledger reconciliation data" },
      { status: 500 }
    );
  }
}