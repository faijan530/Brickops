import test from "node:test";
import assert from "node:assert/strict";
import { deriveStatementAvailableAdvance } from "../../src/modules/customer-statement/service/customer-statement.service";

test("statement advance is derived from the statement-period closing balance", () => {
  assert.equal(deriveStatementAvailableAdvance(1200), 0);
  assert.equal(deriveStatementAvailableAdvance(0), 0);
  assert.equal(deriveStatementAvailableAdvance(-500), 500);
});
