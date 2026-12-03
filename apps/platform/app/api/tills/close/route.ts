import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Close the caller's open till (cash-up).
 *
 * Without `cashCount` the till closes at its tracked `currentBalance`. With a
 * `cashCount` (the physical cash counted at the till), `currentBalance` is set
 * to the counted amount so the cash-up variance is visible. Only the business's
 * own open till can be closed.
 */
export async function POST(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  if (!scope.smeId) {
    return NextResponse.json(
      { error: "No business is linked to this account." },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    tillId?: unknown;
    cashCount?: unknown;
  } | null;

  const tillId = typeof body?.tillId === "string" ? Number(body.tillId) : undefined;
  const cashCount =
    body?.cashCount === undefined ? null : Number(body.cashCount);

  if (cashCount !== null && (!Number.isFinite(cashCount) || cashCount < 0)) {
    return NextResponse.json(
      { error: "Cash count must be zero or more." },
      { status: 400 },
    );
  }

  const till = await prisma.till.findFirst({
    where: {
      smeId: scope.smeId,
      status: "open",
      ...(Number.isFinite(tillId) ? { id: tillId } : {}),
    },
  });
  if (!till) {
    return NextResponse.json({ error: "No open till to close." }, { status: 404 });
  }

  const currentBalance = cashCount === null ? till.currentBalance : cashCount;

  const closed = await prisma.till.update({
    where: { id: till.id },
    data: {
      status: "closed",
      closedAt: new Date(),
      closedBy: scope.user.fullName,
      currentBalance,
    },
  });

  return NextResponse.json(closed);
}