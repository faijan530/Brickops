# BrickOps — P0 Production Readiness Master Tracker

Status: **ACTIVE — SINGLE SOURCE OF TRUTH**  
Working branch: `integration/p0-production-ready`  
Base/merge target: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Final merge: only after REL00-REL03 are complete.

## 1. Scope

This branch has only five product workstreams plus final release certification:

1. **Notifications & Alerts**
2. **Auth / Tenant / Plant / Onboarding**
3. **Production Operations**
4. **Unified Customer Statement / PDF**
5. **WhatsApp / Customer Communication**
6. **Final Production-Readiness Certification**

Everything else is outside this program.

**Out of scope:** Curing, Referral Rewards, Promotions/Subscription Credits, Acquisition, Adoption, Contextual Help, Customer Support/Assisted Service.

## 2. Current status

| Workstream | Status |
|---|---|
| Notifications | **DONE** |
| Auth / Tenant / Plant / Onboarding | **A01-A04 DONE; A05 VERIFYING; A07 PENDING** |
| Production Operations | **D00-D08 PENDING** |
| Customer Statement / PDF | **Main implementation DONE; 2 residual tasks PENDING** |
| WhatsApp / Customer Communication | **Main implementation DONE; 2 residual tasks PENDING** |
| Final release certification | **REL00-REL03 PENDING** |

### Remaining mandatory count

- **19 active tasks**
- **1 currently VERIFYING:** A05
- **18 pending/blocked after A05**

Do not use the old 92-task or 67-task counts.

---

# 3. COMPLETED / ALREADY INTEGRATED SCOPE

These items belong to the approved program but are already done. Do not rebuild them.

## 3.1 Consolidation baseline — DONE

- Customer Statement/PDF source branch consolidated.
- Notifications source branch semantically ported and hardened.
- WhatsApp/Customer Communication source branch semantically ported and hardened.
- P2C-11 verified already contained in `release/phase-2`.
- P2C-12/P2C-12.2 verified already contained in `release/phase-2`.
- Historical-source consolidation INT-00…INT-13 complete.

## 3.2 Notifications — N00-N07 DONE

| ID | Completed task | Status |
|---|---|---|
| N00 | Consolidated notification baseline audit | DONE |
| N01 | Notification API/security/targeting hardening | DONE |
| N02 | Web notification bell/center/realtime certification | DONE |
| N03 | Mobile notification/push/deep-link certification | DONE |
| N04 | Durable notification outbox | DONE |
| N05 | Delivery/retry/provider handling | DONE |
| N06 | Actionable evaluator/dedupe/stale-condition hardening | DONE |
| N07 | Final notification security/concurrency/Web/Mobile certification | DONE |

Notifications remain part of final REL02 regression only.

## 3.3 Auth / Tenant / Plant completed work

| ID | Completed task | Status |
|---|---|---|
| A00 | Current-state reconciliation; preserve existing password recovery/multi-plant behavior | DONE |
| A01 | Own sessions list + revoke one + revoke others + safe logout/revocation | DONE |
| A02 | Tenant business profile + timezone + locale | DONE |
| A03 | Safe tenant logo upload/remove/storage + Web profile UI | DONE |
| A04 | Plant metadata + deterministic default-plant semantics | DONE |

### Existing onboarding core — already present

The release baseline already has persisted onboarding status, first-plant/default-master setup, backend status API, and Web/Mobile resume/routing.

Therefore **A06 reimplementation is NOT_REQUIRED**. Existing onboarding is certified as part of A07.

## 3.4 Customer Statement / PDF — main implementation DONE

Already present on this branch:

- authoritative backend statement export;
- sold item name/type;
- quantity;
- rate;
- line amount;
- transport;
- GST/invoice reference;
- opening/closing/current balance handling;
- full ledger export rather than screen pagination;
- multi-page backend PDF;
- same backend PDF consumed by Web and Mobile;
- no separate Mobile/Web PDF renderer.

Only CS-R01 and CS-R02 remain.

## 3.5 WhatsApp / Customer Communication — main implementation DONE

Already present:

- invoice sharing;
- customer statement sharing;
- outstanding reminder;
- payment receipt JSON/PDF;
- editable Web share composer;
- Mobile share composer;
- authenticated PDF sharing;
- WhatsApp deep-link;
- generic native-share fallback;
- truthful share status (does not claim delivered/read);
- non-financial share audit;
- missing-number fallback.

Only W-R01 and W-R02 remain.

---

# 4. ACTIVE TASKS — THESE ARE THE ONLY TASKS TO EXECUTE

## A05 — Active Plant Safety
**Status: VERIFYING**

Goal: no stale session or client state may continue operating on a plant after plant access is removed or the plant is inactive.

Remaining verification/fixes:
- membership removed while session is active;
- plant inactivated while session is active;
- stale `activePlantId` rejected server-side;
- non-Owner with zero memberships gets no global access;
- Owner retains explicit all-plant authority;
- Web forces explicit valid plant reselection;
- Mobile refresh/session sync removes invalid plant context;
- stale/offline Mobile state cannot write to inaccessible plant;
- focused security/concurrency/regression evidence.

Do not rebuild the active-plant implementation already present.

## A07 — Final Auth / Tenant / Plant / Existing-Onboarding Certification
**Status: PENDING — after A05**

Certify end-to-end:
- registration/login;
- current sessions/revocation;
- tenant business profile;
- tenant logo;
- plant metadata/default plant;
- staff/plant assignment;
- access removal and reselection;
- forgot/reset password and old-session revocation;
- existing onboarding resume/status;
- tenant/plant/RBAC isolation;
- affected Web/Mobile/offline flows.

No new onboarding state machine.

---

# 5. PRODUCTION OPERATIONS — D00-D08

## D00 — Machine & Shift Masters
**Status: PENDING**

Add the smallest production-safe plant-scoped Machine and structured Shift masters:
- list/create/update/inactivate;
- tenant/plant isolation;
- history-safe inactive references;
- duplicate validation;
- safe additive migration.

## D01 — Structured Production References
**Status: BLOCKED by D00**

Add optional:
- `machineId`;
- structured `shiftId` while keeping legacy free-text shift;
- `supervisorUserId`;
- `plannedQuantity`.

Validate active same-tenant/same-plant references for new production. Historical inactive references remain readable.

## D02 — Material Variance / Process Wastage Analytics
**Status: PENDING after required D01 foundation**

Expose:
- standard material quantity;
- actual material quantity;
- variance quantity/percentage;
- optional process-wastage analytics.

No duplicate stock movement. Existing consumed quantity remains stock truth.

## D03 — Historical Direct Production Cost
**Status: PENDING**

Extend current production cost snapshots safely:
- material cost;
- explicitly linked labour;
- explicitly linked direct expense where deterministic;
- total direct cost;
- cost per brick;
- historical immutability.

Never infer all plant/day labour or expenses.

## D04 — Production Reversal Engine
**Status: PENDING**

Implement safe transactional reversal:
- required reason;
- compensate finished stock;
- restore exact raw-material consumption;
- compensating ledgers;
- audit;
- immutable REVERSED state;
- no hard delete.

## D05 — Reversal Conflict / Concurrency / Exactly-Once
**Status: PENDING after D04**

Protect reversal when produced stock was already consumed by sale/damage/adjustment/other downstream activity.

Required:
- explicit conflict;
- concurrent reversal safety;
- sale-vs-reversal race safety;
- retry/idempotency;
- no negative/corrupt stock;
- full rollback on transaction failure.

## D06 — Correct Entry Flow
**Status: PENDING after D05**

Correction means:
1. reverse incorrect production;
2. create a new corrected production.

No arbitrary edit of posted stock-affecting production.

Web/Mobile must use the same rule.

## D07 — Production History / Reports / Operational Visibility
**Status: PENDING**

Complete useful production visibility:
- filters by date/plant/product/machine/shift/supervisor/status;
- variance reporting;
- direct-cost reporting;
- productivity information;
- only actionable alerts through existing notification architecture.

Do not build another dashboard/domain.

## D08 — Production Final Certification
**Status: PENDING after D00-D07**

Certify:
- production creation;
- recipe/material consumption;
- machine/shift/supervisor metadata;
- overrides;
- material and finished stock;
- cost snapshot;
- variance;
- reversal;
- downstream reversal conflict;
- Correct Entry;
- sales/damage/labour interaction;
- notification/audit integration;
- offline production-create regression;
- tenant/plant security;
- concurrency/idempotency.

---

# 6. CUSTOMER STATEMENT / PDF — RESIDUAL ONLY

## CS-R01 — Statement Security & Document Hardening
**Status: PENDING**

Only close the known remaining gaps:
- one central tenant/plant/RBAC authority for statement view/export/share;
- safe policy for tenant-wide/unallocated customer financial records;
- invalid date-range rejection;
- large statement/resource behavior;
- production-safe Unicode/non-Latin customer text in PDFs;
- successful-generation audit timing;
- safe headers and filenames;
- no mutation of ledger/stock/payment truth.

Do not rebuild statement calculation or PDF data sourcing.

## CS-R02 — Final Statement Certification
**Status: BLOCKED by CS-R01**

Certify:
- opening/closing/outstanding/advance;
- sale item/type/quantity/rate/amount;
- transport/GST/invoice references;
- payments/adjustments;
- cancelled/reversed records according to current policy;
- one-page and multi-page output;
- exact same backend PDF on Web and Mobile;
- tenant/plant/BOLA negatives;
- no duplicate client-side renderer;
- statement generation has zero financial/stock side effects.

---

# 7. WHATSAPP / CUSTOMER COMMUNICATION — RESIDUAL ONLY

## W-R01 — Source Security & Document Alignment
**Status: BLOCKED by CS-R01**

Ensure communication reuses—not duplicates—the authoritative source rules:
- statement/reminder inherits central statement authorization;
- invoice read/share uses correct plant scope;
- receipt/invoice/statement customer documents follow the production-safe document text path;
- no communication-specific financial calculation;
- no independent duplicate authorization model.

## W-R02 — Final WhatsApp / Native Share Certification
**Status: BLOCKED by W-R01 + CS-R02**

Certify this real flow:

```text
credit sale
→ share invoice
→ share statement / outstanding reminder
→ receive payment
→ share receipt
→ share updated statement
```

Also verify:
- customer has no phone;
- invalid phone;
- zero due / advance balance;
- reversed payment;
- cancelled invoice;
- Web Share API fallback;
- Mobile native PDF share;
- WhatsApp deep-link fallback;
- user can edit message;
- no false delivered/read claim;
- privacy-safe audit/analytics;
- no financial/stock mutation caused by sharing.

Order/Challan sharing is not required while their owning source domains are absent.

---

# 8. FINAL RELEASE CERTIFICATION

## REL00 — Scope & Evidence Closure
**Status: BLOCKED**

Confirm every approved task is DONE/NOT_REQUIRED with committed evidence.

No excluded module may be reintroduced as a release blocker.

## REL01 — Database / Security / Integrity Certification
**Status: BLOCKED**

Verify:
- forward migrations on populated DB;
- tenant isolation;
- plant isolation;
- RBAC;
- session security;
- stock integrity;
- material/finished-goods ledgers;
- customer/vendor/payment integrity;
- production reversal integrity;
- billing/subscription regression where touched.

## REL02 — Combined Backend / Web / Mobile Regression
**Status: BLOCKED**

Run/perform the agreed final verification for:
- Notifications;
- Auth/Tenant/Plant/Onboarding;
- Production;
- Customer Statement/PDF;
- WhatsApp/Customer Communication;
- existing P2C-11/P2C-12 behavior affected by shared code;
- Web;
- Mobile;
- offline flows;
- negative/security cases.

No CI or GitHub workflow changes.

## REL03 — Release Candidate Review
**Status: BLOCKED**

Final production-readiness review:
- all P0 evidence complete;
- no unresolved P0 security/data/stock/financial/document/cross-platform defect;
- branch clean;
- migration sequence safe;
- no accidental unrelated changes.

Then open:

`integration/p0-production-ready → release/phase-2`

---

# 9. Task Count

## Completed approved work

- Notifications N00-N07: **8 DONE**
- Auth A00-A04: **5 DONE**
- A06: **NOT_REQUIRED / covered by existing release onboarding**
- Statement main integration: **DONE**
- WhatsApp main integration: **DONE**
- Consolidation INT-00…INT-13: **DONE**

## Remaining mandatory tasks

| Area | IDs | Count |
|---|---|---:|
| Auth/Plant finalization | A05, A07 | 2 |
| Production | D00-D08 | 9 |
| Customer Statement residual | CS-R01, CS-R02 | 2 |
| WhatsApp residual | W-R01, W-R02 | 2 |
| Final release | REL00-REL03 | 4 |
| **TOTAL REMAINING** |  | **19** |

---

# 10. Execution Order

```text
CURRENT
A05 → A07

PRODUCTION
D00 → D01 → D02/D03 → D04 → D05 → D06/D07 → D08

DOCUMENTS / COMMUNICATION
CS-R01 → CS-R02
CS-R01 → W-R01
CS-R02 + W-R01 → W-R02

FINAL
A07 + D08 + CS-R02 + W-R02 + Notifications DONE
→ REL00
→ REL01 + REL02
→ REL03
→ PR to release/phase-2
```

Independent unblocked work may be done only deliberately. Keep one bounded task/change at a time.

# 11. Execution Rules

- This file is the **single task/scope authority**.
- Inspect current implementation before changing code.
- Never rebuild functionality already present.
- Never execute out-of-scope modules.
- Preserve live data and backward compatibility.
- Use forward-only migrations.
- No direct production-data manipulation.
- No CI setup.
- No GitHub workflow changes.
- Commit small, safe changes immediately.
- Record evidence before marking a task DONE.
