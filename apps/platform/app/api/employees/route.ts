import { prisma } from "@kora/database";
import { withAuth, requireScope } from "@kora/auth";
import { NextResponse } from "next/server";

/**
 * Employee accounts for the SME.
 * An SME has members with roles: OWNER, MANAGER, CASHIER.
 * This endpoint lists members and allows creating/updating them.
 */
export async function GET(request: Request) {
  const auth = await withAuth("SME", "ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("SME", "ADMIN");
  const members = await prisma.sMEMember.findMany({
    where: { smeId: scope.smeId },
    include: { user: { select: { id: true, email: true, fullName: true } } },
    orderBy: { joinedAt: "desc" },
  });

  return NextResponse.json(members);
}

/** Create or update an SME member (admin only). */
export async function POST(request: Request) {
  const auth = await withAuth("ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("ADMIN");
  const { name, email, role } = await request.json();

  if (!name || !email || !role) {
    return NextResponse.json({ error: "name, email, and role required." }, { status: 400 });
  }

  // Validate role against SmeMemberRole enum
  const validRoles = ["OWNER", "MANAGER", "CASHIER"] as const;
  if (!validRoles.includes(role)) {
    return NextResponse.json({ error: `Invalid role. Must be one of: ${validRoles.join(", ")}.` }, { status: 400 });
  }

  // Ensure the user exists
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  // Upsert the SME member row
  const member = await prisma.sMEMember.upsert({
    where: { smeId_userId: { smeId: scope.smeId, userId: user.id } },
    create: {
      smeId: scope.smeId,
      userId: user.id,
      email,
      role: role as any,
      role: role as any, // Prisma expects the enum value
      isActive: true,
      joinedAt: new Date(),
    },
    update: {
      role: role as any,
      isActive: true,
    },
  });

  return NextResponse.json(member, { status: 201 });
}

/** Remove an SME member (admin only) */
export async function DELETE(request: Request) {
  const auth = await withAuth("ADMIN");
  if (auth.response) return auth.response;

  const scope = await requireScope("ADMIN");
  const { id } = await request.json();

  if (!id) return NextResponse.json({ error: "member id required." }, { status: 400 });

  await prisma.sMEMember.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}