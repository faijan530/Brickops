import { replayQueue } from "./replay";
import type { ProductionEntryPayload } from "./store";

const item = (id: string, state: "pending" | "syncing" | "synced" | "failed" = "pending"): ProductionEntryPayload => ({
  localId: id,
  meta: { createdAt: new Date().toISOString(), state, lastError: null, retryCount: 0 },
  replayContext: { tenantId: "t1", userId: "u1", sessionId: "s1" },
  data: {
    plantId: "p1",
    brickSizeId: "b1",
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `k-${id}`,
    materialConsumptions: [{ materialId: "m1", unitId: "u1", quantityConsumed: 1 }]
  }
});

describe("replayQueue", () => {
  it("cleans up synced items after successful replay", async () => {
    const setQueue = vi.fn();
    const queue = [item("a"), item("b")];

    const result = await replayQueue({
      queue,
      shouldReplay: (q) => q.meta.state === "pending" || q.meta.state === "failed",
      send: vi.fn().mockResolvedValue(undefined),
      setQueue
    });

    expect(result.hasErrors).toBe(false);
    const finalQueue = setQueue.mock.calls.at(-1)?.[0] as ProductionEntryPayload[];
    expect(finalQueue).toEqual([]);
  });

  it("retains failed item for future recovery and increments retry count", async () => {
    const setQueue = vi.fn();
    const queue = [item("a", "failed")];

    const result = await replayQueue({
      queue,
      shouldReplay: (q) => q.meta.state === "pending" || q.meta.state === "failed",
      send: vi.fn().mockRejectedValue(new Error("network down")),
      setQueue
    });

    expect(result.hasErrors).toBe(true);
    const finalQueue = setQueue.mock.calls.at(-1)?.[0] as ProductionEntryPayload[];
    expect(finalQueue).toHaveLength(1);
    expect(finalQueue[0].meta.state).toBe("failed");
    expect(finalQueue[0].meta.retryCount).toBe(1);
  });

  it("skips cross-user replay items on shared devices", async () => {
    const setQueue = vi.fn();
    const queue = [
      item("safe"),
      { ...item("foreign"), replayContext: { tenantId: "t1", userId: "u2", sessionId: "s2" } }
    ];

    const result = await replayQueue({
      queue,
      shouldReplay: (q) =>
        (q.meta.state === "pending" || q.meta.state === "failed") &&
        q.replayContext?.tenantId === "t1" &&
        q.replayContext?.userId === "u1" &&
        q.replayContext?.sessionId === "s1",
      send: vi.fn().mockResolvedValue(undefined),
      setQueue
    });

    expect(result.hasErrors).toBe(false);
    const finalQueue = setQueue.mock.calls.at(-1)?.[0] as ProductionEntryPayload[];
    expect(finalQueue).toHaveLength(1);
    expect(finalQueue[0].localId).toBe("foreign");
  });

  it("skips legacy items without replay context for tenant safety", async () => {
    const setQueue = vi.fn();
    const queue = [{ ...item("legacy"), replayContext: undefined }];

    await replayQueue({
      queue,
      shouldReplay: (q: any) =>
        (q.meta.state === "pending" || q.meta.state === "failed") &&
        q.replayContext?.tenantId === "t1" &&
        q.replayContext?.userId === "u1" &&
        q.replayContext?.sessionId === "s1",
      send: vi.fn().mockResolvedValue(undefined),
      setQueue
    });

    expect(setQueue).not.toHaveBeenCalled();
  });
});
