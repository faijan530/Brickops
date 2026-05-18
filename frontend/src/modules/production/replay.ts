import { productionApi } from "./api";
import type { DamageEntryPayload, LabourEntryPayload, ProductionEntryPayload } from "./store";

type QueueItem = ProductionEntryPayload | LabourEntryPayload | DamageEntryPayload;

export async function replayQueue<T extends QueueItem>(input: {
  queue: T[];
  shouldReplay: (item: T) => boolean;
  send: (item: T) => Promise<void>;
  setQueue: (queue: T[]) => void;
}) {
  const replayable = input.queue.filter((item) => input.shouldReplay(item));
  if (!replayable.length) return { hasErrors: false };

  const updated = [...input.queue];
  let hasErrors = false;

  for (const item of replayable) {
    const idx = updated.findIndex((x) => x.localId === item.localId);
    if (idx === -1) continue;
    updated[idx].meta.state = "syncing";
    input.setQueue([...updated]);

    try {
      await input.send(updated[idx]);
      updated[idx].meta.state = "synced";
      updated[idx].meta.lastError = null;
    } catch (err: any) {
      hasErrors = true;
      updated[idx].meta.state = "failed";
      updated[idx].meta.lastError = err?.response?.data?.message ?? err.message ?? "Unknown error";
      updated[idx].meta.retryCount += 1;
    }
  }

  input.setQueue(updated.filter((item) => item.meta.state !== "synced"));
  return { hasErrors };
}

export const productionReplayApi = {
  production: async (item: ProductionEntryPayload): Promise<void> => {
    await productionApi.createProduction(item.data);
  },
  labour: async (item: LabourEntryPayload): Promise<void> => {
    await productionApi.createLabourEntry(item.data);
  },
  damage: async (item: DamageEntryPayload): Promise<void> => {
    await productionApi.createDamageEntry(item.data);
  }
};
