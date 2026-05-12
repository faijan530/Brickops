import { useVendorStore } from "./store";

describe("vendor store queue", () => {
  beforeEach(() => {
    useVendorStore.getState().initializeScope("tenant-a", "user-a");
    useVendorStore.setState({ vendors: [], summaries: [], ledgerByVendor: {}, queue: [] });
  });

  it("enqueues and dequeues offline payment items", () => {
    const id = useVendorStore.getState().enqueuePayment({
      vendorId: "v-1",
      amount: 500,
      paymentMethod: "CASH",
      paymentDate: "2026-05-11T00:00:00.000Z",
      notes: "offline"
    });

    expect(useVendorStore.getState().queue).toHaveLength(1);
    expect(useVendorStore.getState().queue[0].localId).toBe(id);

    useVendorStore.getState().dequeuePayment(id);
    expect(useVendorStore.getState().queue).toHaveLength(0);
  });

  it("stores ledger cache per vendor without duplication", () => {
    useVendorStore.getState().setVendorLedgerCache("v-1", [
      {
        id: "l-1",
        vendorId: "v-1",
        entryType: "PAYMENT",
        debit: "0",
        credit: "100",
        balanceAfter: "-100",
        createdAt: "2026-05-11T00:00:00.000Z"
      }
    ] as any);
    useVendorStore.getState().setVendorLedgerCache("v-1", [
      {
        id: "l-2",
        vendorId: "v-1",
        entryType: "ADJUSTMENT",
        debit: "50",
        credit: "0",
        balanceAfter: "-50",
        createdAt: "2026-05-12T00:00:00.000Z"
      }
    ] as any);

    expect(useVendorStore.getState().ledgerByVendor["v-1"]).toHaveLength(1);
    expect(useVendorStore.getState().ledgerByVendor["v-1"][0].id).toBe("l-2");
  });
});
