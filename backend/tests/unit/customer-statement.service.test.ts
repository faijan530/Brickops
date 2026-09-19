import test from "node:test";
import assert from "node:assert/strict";
import { deriveStatementAvailableAdvance } from "../../src/modules/customer-statement/service/customer-statement.service";

test("statement export fallback derives advance from negative closing when account summary is unavailable", () => {
  assert.equal(deriveStatementAvailableAdvance(1200), 0);
  assert.equal(deriveStatementAvailableAdvance(0), 0);
  assert.equal(deriveStatementAvailableAdvance(-500), 500);
});
