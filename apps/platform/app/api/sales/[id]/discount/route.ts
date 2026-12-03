import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Apply a discount to a sale (admin only).
 * Reduces the totalAmount and posts a ledger adjustment.
 * In a full implementation this would create a Discount model and audit trail.
 * For now it is a server-side guard: the client must already have computed the
 * discounted total before calling this endpoint.
 */
export async function POST(request: Request) {
  const auth = await withAuth("ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("ADMIN");
  const body = await request.json();

  const { saleId, discountAmount } = body;
  if (!saleId || typeof discountAmount !== "number" || discountAmount <= 0) {
    return NextResponse.json({ error: "saleId and positive discountAmount required." }, { status: 400 });
  }

  const sale = await prisma.sale.findUnique({ where: { id: saleId } });
  if (!sale) return NextResponse.json({ error: "Sale not found." }, { status: 404 });
  if (!scope.isAdmin) return NextResponse.json({ error: "Admin only." }, { status: 403 });

  // Soft reversal: mark the sale as discounted and adjust the ledger.
  // We debit the SME wallet and credit revenue for the discount amount.
  const discountRef = `DISCOUNT-${saleId}-${Date.now().toString(36)}`;

  try {
    const [updated] = await prisma.$transaction(async (tx) => {
      // 1. Post a ledger adjustment for the discount (wallet debit, revenue credit)
      await tx.ledgerEntry.createMany({
        data: [
          {
            transactionId: sale.transactionId ?? sale.id,
            accountCode: "SME_WALLET",
            direction: "DEBIT",
            amount: discountAmount,
            narration: `Discount reversal — sale ${sale.id}`,
            smeId: sale.smeId,
          },
          {
            transactionId: sale.transactionId ?? sale.id,
            accountCode: "REVENUE",
            direction: "CREDIT",
            amount: discountAmount,
            narration: `Discount reversal — sale ${sale.id}`,
            smeId: sale.smeId,
          },
        ],
      });

      // 2. Reduce the sale's platformFee and totalAmount proportionally
      // (here we simply reduce totalAmount; a real system would have a Discount model)
      const updatedSale = await tx.sale.update({
        where: { id: saleId },
        data: {
          totalAmount: { decrement: discountAmount },
          platformFee: Math.max(0, sale.platformFee - discountAmount),
        },
        select: { id: true, totalAmount: true, platformFee: true },
      });

      return [updated, sale];
    });

    return NextResponse.json({
      ok: true,
      sale: { id: updated.id, totalAmount: updated.totalAmount, platformFee: updated.platformFee },
      discountAmount,
    });
  } catch (error) {
    console.error("Sale discount error:", error);
    return NextResponse.json({ error: "Failed to apply discount." }, { status: 500 });
  }
}