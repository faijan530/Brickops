import { prisma } from "../core/prisma/client";

export async function runLabourCategoryBackfill() {
  console.log("[Backfill] Starting LabourCategory migration & backfill...");

  // Phase 3 Initial Checksums
  const workEntryCountPre = await prisma.labourWorkEntry.count();
  const workAmountAggPre = await prisma.labourWorkEntry.aggregate({
    _sum: { finalAmount: true }
  });
  const outstandingAggPre = await prisma.labourAccountSummary.aggregate({
    _sum: { currentOutstanding: true }
  });

  const preWorkAmount = workAmountAggPre._sum.finalAmount ? Number(workAmountAggPre._sum.finalAmount) : 0;
  const preOutstanding = outstandingAggPre._sum.currentOutstanding ? Number(outstandingAggPre._sum.currentOutstanding) : 0;

  // 1. Unmapped LabourWorkEntries
  const unmappedWorkEntries = await prisma.labourWorkEntry.findMany({
    where: { labourCategoryId: null },
    select: { id: true, tenantId: true, categoryId: true, createdBy: true }
  });

  // 2. Unmapped Labours
  const unmappedLabours = await prisma.labour.findMany({
    where: { defaultCategoryId: { not: null }, defaultLabourCategoryId: null },
    select: { id: true, tenantId: true, defaultCategoryId: true, createdBy: true }
  });

  console.log(`[Backfill] Unmapped LabourWorkEntries: ${unmappedWorkEntries.length}, Unmapped Labours: ${unmappedLabours.length}`);

  // Map to cache created/reused LabourCategory by (tenantId:normalizedName)
  const categoryCache = new Map<string, string>();

  // Process ExpenseCategories referenced in LabourWorkEntry
  const expenseCatIds = Array.from(
    new Set([
      ...unmappedWorkEntries.map((e) => e.categoryId).filter((id): id is string => Boolean(id)),
      ...unmappedLabours.map((l) => l.defaultCategoryId).filter((id): id is string => Boolean(id))
    ])
  );

  for (const expCatId of expenseCatIds) {
    const expCat = await prisma.expenseCategory.findUnique({ where: { id: expCatId } });
    if (!expCat) continue;

    const normalizedName = expCat.name.trim();
    const cacheKey = `${expCat.tenantId}:${normalizedName.toLowerCase()}`;

    let labourCatId = categoryCache.get(cacheKey);

    if (!labourCatId) {
      // Check database
      let labourCat = await prisma.labourCategory.findFirst({
        where: {
          tenantId: expCat.tenantId,
          name: { equals: normalizedName, mode: "insensitive" }
        }
      });

      if (!labourCat) {
        labourCat = await prisma.labourCategory.create({
          data: {
            tenantId: expCat.tenantId,
            name: normalizedName,
            description: expCat.description || null,
            status: expCat.status,
            createdBy: unmappedWorkEntries.find((u) => u.categoryId === expCat.id)?.createdBy || unmappedLabours.find((l) => l.defaultCategoryId === expCat.id)?.createdBy || "00000000-0000-0000-0000-000000000000",
            deletedAt: expCat.deletedAt || null
          }
        });
        console.log(`[Backfill] Created LabourCategory: "${labourCat.name}" (${labourCat.id}) for tenant ${expCat.tenantId}`);
      }

      labourCatId = labourCat.id;
      categoryCache.set(cacheKey, labourCatId);
    }

    // Update LabourWorkEntries
    const updatedEntries = await prisma.labourWorkEntry.updateMany({
      where: { categoryId: expCatId, labourCategoryId: null },
      data: { labourCategoryId: labourCatId }
    });

    // Update Labours
    const updatedLabours = await prisma.labour.updateMany({
      where: { defaultCategoryId: expCatId, defaultLabourCategoryId: null },
      data: { defaultLabourCategoryId: labourCatId }
    });

    if (updatedEntries.count > 0 || updatedLabours.count > 0) {
      console.log(`[Backfill] Mapped ExpenseCategory "${expCat.name}" -> LabourCategory (${labourCatId}): ${updatedEntries.count} work entries, ${updatedLabours.count} default daily rates.`);
    }
  }

  // Phase 3 Verification
  const remainingUnmapped = await prisma.labourWorkEntry.count({
    where: { labourCategoryId: null }
  });

  const workAmountAggPost = await prisma.labourWorkEntry.aggregate({
    _sum: { finalAmount: true }
  });
  const outstandingAggPost = await prisma.labourAccountSummary.aggregate({
    _sum: { currentOutstanding: true }
  });

  const postWorkAmount = workAmountAggPost._sum.finalAmount ? Number(workAmountAggPost._sum.finalAmount) : 0;
  const postOutstanding = outstandingAggPost._sum.currentOutstanding ? Number(outstandingAggPost._sum.currentOutstanding) : 0;

  console.log("=== MIGRATION VERIFICATION SUMMARY ===");
  console.log(`- Remaining Unmapped Work Entries: ${remainingUnmapped}`);
  console.log(`- Total Work Amount (Pre/Post): ₹${preWorkAmount} / ₹${postWorkAmount}`);
  console.log(`- Total Account Outstanding (Pre/Post): ₹${preOutstanding} / ₹${postOutstanding}`);

  if (remainingUnmapped > 0) {
    throw new Error(`Migration error: ${remainingUnmapped} LabourWorkEntries remain unmapped!`);
  }
  if (preWorkAmount !== postWorkAmount) {
    throw new Error(`Migration error: Financial mismatch in Total Work Amount! Pre: ${preWorkAmount}, Post: ${postWorkAmount}`);
  }
  if (preOutstanding !== postOutstanding) {
    throw new Error(`Migration error: Financial mismatch in Account Outstanding! Pre: ${preOutstanding}, Post: ${postOutstanding}`);
  }

  console.log("[Backfill] SUCCESS: All LabourCategory migration invariants verified!");
}

if (require.main === module) {
  runLabourCategoryBackfill()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Backfill] FAILED:", err);
      process.exit(1);
    });
}
