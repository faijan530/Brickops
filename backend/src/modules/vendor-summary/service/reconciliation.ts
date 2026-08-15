import { Prisma } from "@prisma/client";

type VendorSummaryTx = Pick<
  Prisma.TransactionClient,
  "materialPurchase" | "vendorPayment" | "vendorLedger" | "vendorAccountSummary"
>;

const zero = new Prisma.Decimal(0);

export async function reconcileVendorAccountSummaryTx(tx: VendorSummaryTx, tenantId: string, vendorId: string) {
  const [purchaseAgg, paymentAgg, ledgerAgg, latestPurchase, latestPayment] = await Promise.all([
    tx.materialPurchase.aggregate({
      where: { tenantId, vendorId },
      _sum: { totalAmount: true }
    }),
    tx.vendorPayment.aggregate({
      where: { tenantId, vendorId },
      _sum: { amount: true }
    }),
    tx.vendorLedger.aggregate({
      where: { tenantId, vendorId },
      _sum: { debit: true, credit: true }
    }),
    tx.materialPurchase.findFirst({
      where: { tenantId, vendorId },
      orderBy: { purchaseDate: "desc" },
      select: { purchaseDate: true }
    }),
    tx.vendorPayment.findFirst({
      where: { tenantId, vendorId },
      orderBy: { paymentDate: "desc" },
      select: { paymentDate: true }
    })
  ]);

  const totalPurchase = purchaseAgg._sum.totalAmount ?? zero;
  const totalPaid = paymentAgg._sum.amount ?? zero;
  const ledgerDebit = ledgerAgg._sum.debit ?? zero;
  const ledgerCredit = ledgerAgg._sum.credit ?? zero;
  const netLedgerBalance = ledgerDebit.sub(ledgerCredit);
  const currentOutstanding = Prisma.Decimal.max(zero, netLedgerBalance);
  const availableAdvance = Prisma.Decimal.max(zero, netLedgerBalance.neg());

  const existingSummary = await tx.vendorAccountSummary.findFirst({ where: { tenantId, vendorId } });
  const data = {
    totalPurchase,
    totalPaid,
    currentOutstanding,
    availableAdvance,
    lastPurchaseDate: latestPurchase?.purchaseDate ?? null,
    lastPaymentDate: latestPayment?.paymentDate ?? null
  };

  if (existingSummary) {
    return tx.vendorAccountSummary.update({
      where: { id: existingSummary.id },
      data
    });
  }

  return tx.vendorAccountSummary.create({
    data: {
      tenantId,
      vendorId,
      ...data
    }
  });
}

