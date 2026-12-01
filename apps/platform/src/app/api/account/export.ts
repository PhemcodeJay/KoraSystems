import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../../../../generated/client";
import { auth } from "../../../../packages/auth/src";

const here = dirname(fileURLToPath(import.meta_url));
const repoRoot = join(here, "..", "..", "..");

export default async function handler(req: any, res: any) {
  try {
    // Auth check - requires valid session
    const session = await auth.api.getSession(req);
    if (!session?.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Export user data based on role
    const userId = session.user.id;
    const userRole = session.user.role;

    let data: any;

    if (userRole === "SME") {
      // Export SME data: user, sme, products, sales, ledger entries
      const [user, sme, products, sales, ledgerEntries] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          include: { sme: true, sales: true, ledgerEntries: true },
        }),
        prisma.sME.findUnique({ where: { userId } }),
        prisma.product.findMany({ where: { smeId: sme?.id } }),
        prisma.sale.findMany({
          where: { smeId: sme?.id },
          include: { saleItems: true },
        }),
        prisma.ledgerEntry.findMany({
          where: { smeId: sme?.id },
          orderBy: { postedAt: "desc" },
        }),
      ]);

      data = {
        user,
        sme,
        products,
        sales,
        ledgerEntries,
      };
    } else if (userRole === "CUSTOMER") {
      // Export customer data
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { customer: true, sales: true },
      });

      data = {
        user,
        customer: user?.customer,
        sales: user?.sales?.length ? user.sales : [],
      };
    } else {
      res.status(403).json({ error: "Export not available for this role" });
      return;
    }

    // Remove sensitive fields before export
    const sanitizedData = sanitizeForExport(data);

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="kora-export-${new Date().toISOString()}.json"`
    );
    res.setHeader("Content-Type", "application/json");
    res.status(200).json(sanitizedData);
  } catch (error) {
    console.error("Export error:", error);
    res.status(500).json({ error: "Failed to export data" });
  }
}

/** Remove sensitive fields from exported data */
function sanitizeForExport(data: any): any {
  if (data && typeof data === "object") {
    if (Array.isArray(data)) {
      return data.map(sanitizeForExport);
    }
    const { passwordHash, ...rest } = data;
    return sanitizeForExport(rest);
  }
  return data;
}