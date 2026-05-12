import { processVendorPaymentQueue } from "./hooks";

describe("processVendorPaymentQueue", () => {
  it("dequeues items after successful reconnect sync", async () => {
    const createPayment = vi.fn().mockResolvedValue({});
    const dequeue = vi.fn();
    const updateState = vi.fn();

    await processVendorPaymentQueue({
      queue: [
        { localId: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH", paymentDate: "2026-05-11T00:00:00.000Z", notes: "" },
        { localId: "l2", vendorId: "v1", amount: 200, paymentMethod: "UPI", paymentDate: "2026-05-11T00:00:00.000Z", notes: "" }
      ],
      isOnline: true,
      isMutationPending: false,
      createPayment,
      dequeue,
      updateState
    });

    expect(createPayment).toHaveBeenCalledTimes(2);
    expect(createPayment).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ idempotencyKey: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH" })
    );
    expect(createPayment).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ idempotencyKey: "l2", vendorId: "v1", amount: 200, paymentMethod: "UPI" })
    );
    expect(dequeue).toHaveBeenCalledWith("l1");
    expect(dequeue).toHaveBeenCalledWith("l2");
  });

  it("stops sync at first failing item", async () => {
    const createPayment = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("network"));
    const dequeue = vi.fn();
    const updateState = vi.fn();

    await processVendorPaymentQueue({
      queue: [
        { localId: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH", paymentDate: "2026-05-11T00:00:00.000Z", notes: "" },
        { localId: "l2", vendorId: "v1", amount: 200, paymentMethod: "UPI", paymentDate: "2026-05-11T00:00:00.000Z", notes: "" }
      ],
      isOnline: true,
      isMutationPending: false,
      createPayment,
      dequeue,
      updateState
    });

    expect(dequeue).toHaveBeenCalledTimes(1);
    expect(dequeue).toHaveBeenCalledWith("l1");
  });

  it("does not process queue when offline", async () => {
    const createPayment = vi.fn();
    const dequeue = vi.fn();
    const updateState = vi.fn();
    await processVendorPaymentQueue({
      queue: [{ localId: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH", paymentDate: "2026-05-11T00:00:00.000Z" }],
      isOnline: false,
      isMutationPending: false,
      createPayment,
      dequeue,
      updateState
    });
    expect(createPayment).not.toHaveBeenCalled();
    expect(dequeue).not.toHaveBeenCalled();
  });

  it("retries failed item on next replay without skipping order", async () => {
    const dequeue = vi.fn();
    const updateState = vi.fn();
    const createPaymentFirst = vi.fn().mockRejectedValueOnce(new Error("temporary failure"));

    await processVendorPaymentQueue({
      queue: [
        { localId: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH", paymentDate: "2026-05-11T00:00:00.000Z" },
        { localId: "l2", vendorId: "v1", amount: 200, paymentMethod: "UPI", paymentDate: "2026-05-11T00:00:00.000Z" }
      ],
      isOnline: true,
      isMutationPending: false,
      createPayment: createPaymentFirst,
      dequeue,
      updateState
    });

    expect(dequeue).not.toHaveBeenCalled();

    const createPaymentSecond = vi.fn().mockResolvedValue({});
    await processVendorPaymentQueue({
      queue: [
        { localId: "l1", vendorId: "v1", amount: 100, paymentMethod: "CASH", paymentDate: "2026-05-11T00:00:00.000Z" },
        { localId: "l2", vendorId: "v1", amount: 200, paymentMethod: "UPI", paymentDate: "2026-05-11T00:00:00.000Z" }
      ],
      isOnline: true,
      isMutationPending: false,
      createPayment: createPaymentSecond,
      dequeue,
      updateState
    });

    expect(createPaymentSecond).toHaveBeenCalledTimes(2);
    expect(dequeue).toHaveBeenCalledWith("l1");
    expect(dequeue).toHaveBeenCalledWith("l2");
  });

  it("preserves actor identity by skipping replay for different logged-in user", async () => {
    const dequeue = vi.fn();
    const createPayment = vi.fn();
    const updateState = vi.fn();

    await processVendorPaymentQueue({
      queue: [
        {
          localId: "l1",
          vendorId: "v1",
          amount: 100,
          paymentMethod: "CASH",
          paymentDate: "2026-05-11T00:00:00.000Z",
          queuedByUserId: "user-a"
        }
      ],
      isOnline: true,
      isMutationPending: false,
      currentUserId: "user-b",
      createPayment,
      dequeue,
      updateState
    });

    expect(createPayment).not.toHaveBeenCalled();
    expect(dequeue).not.toHaveBeenCalled();
  });
});
