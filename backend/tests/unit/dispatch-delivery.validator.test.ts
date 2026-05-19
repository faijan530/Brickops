import test from "node:test";
import assert from "node:assert/strict";
import { createDispatchSchema, listDispatchesSchema, updateDispatchStatusSchema } from "../../src/modules/dispatch/validator/dispatch.validator";
import { createDeliverySchema } from "../../src/modules/delivery/validator/delivery.validator";

test("unit: dispatch status validator rejects invalid transition target", () => {
  const parsed = updateDispatchStatusSchema.safeParse({
    body: { dispatchStatus: "PENDING", idempotencyKey: "idem-12345678" },
    params: { id: "11111111-1111-1111-1111-111111111111" },
    query: {}
  });
  assert.equal(parsed.success, false);
});

test("unit: dispatch list validator accepts search and date filters", () => {
  const parsed = listDispatchesSchema.safeParse({
    body: {},
    params: {},
    query: {
      vehicleSearch: "MP09",
      driverSearch: "driver",
      dispatchDateFrom: new Date().toISOString(),
      dispatchDateTo: new Date().toISOString()
    }
  });
  assert.equal(parsed.success, true);
});

test("unit: dispatch create validator requires operational fields", () => {
  const parsed = createDispatchSchema.safeParse({
    body: { saleId: "11111111-1111-1111-1111-111111111111", driverName: "X", dispatchDate: new Date().toISOString(), idempotencyKey: "idem-12345678" },
    params: {},
    query: {}
  });
  assert.equal(parsed.success, false);
});

test("unit: delivery validator accepts standard delivery payload", () => {
  const parsed = createDeliverySchema.safeParse({
    body: {
      dispatchId: "11111111-1111-1111-1111-111111111111",
      deliveredAt: new Date().toISOString(),
      idempotencyKey: "idem-12345678"
    },
    params: {},
    query: {}
  });
  assert.equal(parsed.success, true);
});
