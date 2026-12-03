import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Open a till (cash drawer) for the caller's business.
 *
 * An SME may have only one open till at a time, so opening a second till while
 * one is open returns 409. The opening balance seeds `currentBalance`; every
 * sale recorded against this till draws from it, and close reconciles the
 * counted cash against it.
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
    name?: unknown;
    openingBalance?: unknown;
  } | null;

  const name =
    typeof body?.name === "string" && body.name.trim()
      ? body.name.trim()
      : "Main Till";
  const openingBalance = Number(body?.openingBalance ?? 0);
  if (!Number.isFinite(openingBalance) || openingBalance < 0) {
    return NextResponse.json(
      { error: "Opening balance must be zero or more." },
      { status: 400 },
    );
  }

  const existing = await prisma.till.findFirst({
    where: { smeId: scope.smeId, status: "open" },
  });
  if (existing) {
    return NextResponse.json(
      {
        error:
          "An open till already exists for this business. Close it before opening another.",
        tillId: existing.id,
      },
      { status: 409 },
    );
  }

  const till = await prisma.till.create({
    data: {
      smeId: scope.smeId,
      name,
      status: "open",
      openingBalance,
      currentBalance: openingBalance,
      openedBy: scope.user.fullName,
      openedAt: new Date(),
    },
  });

  return NextResponse.json(till, { status: 201 });
}