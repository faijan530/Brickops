# BrickOps — Authoritative Active P0 Remaining Work Details

Status: **ACTIVE — APPROVED P0 SCOPE ONLY**  
Branch: `integration/p0-production-ready`  
Release baseline: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Scope correction evidence: `43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md`

## 1. Authority

This is the only detailed execution catalogue for the remaining P0 production-readiness work.

Approved scope:

- P2A-05 Notifications & Alerts;
- P2B-05A Auth / Tenant / Plant / Onboarding;
- P2B-05D Production Operations;
- Unified Customer Statement / PDF;
- P2C-02 WhatsApp / Customer Communication;
- final combined release certification.

Explicitly out of scope:

- Curing / Ready-to-Sell;
- Referral Rewards;
- Promotions / Subscription Credits;
- Acquisition Attribution / Campaign / Partner;
- Trial Activation / Adoption;
- Contextual Help;
- Customer Support / Assisted Service.

Older task documents for those excluded modules are historical only.

## 2. Execution rules

For each active task:

1. Verify current branch and existing implementation first.
2. Implement only the smallest missing gap.
3. Never rebuild capability already present in release/phase-2 or integration.
4. Preserve tenant/plant/RBAC, stock, ledger, billing and financial behavior.
5. Use forward-only safe migrations where schema changes are actually required.
6. Review backend + Web + Mobile impact as applicable.
7. No CI and no GitHub workflow changes.
8. Commit every bounded safe change immediately.
9. Record focused evidence before marking DONE.
10. Work on one active task at a time.

---

## 3. Notifications — COMPLETE

### N07 — Final Notifications certification — DONE

N00-N06 implementation and N07 final certification are complete.

No further notification feature development is planned here unless a concrete regression is found.

Notifications remain part of REL02 combined regression.

---

## 4. Auth / Tenant / Plant / Onboarding

A01-A04 are already DONE with certification evidence.

### A05 — Active-plant invalidation/reselection safety — VERIFYING

Implementation is substantially present. Do not rebuild it.

Remaining work:

- verify stale `activePlantId` cannot authorize access after membership removal;
- verify inactive plant cannot remain operational context;
- verify owner all-plant semantics remain explicit;
- verify non-owner with zero memberships has no global access;
- verify Web explicit reselection after invalidation;
- verify Mobile session refresh/context synchronization;
- verify stale/offline Mobile state cannot write to an inaccessible plant;
- fix only concrete defects found;
- record focused security/regression certification.

### A07 — Final Auth/Tenant/Plant/Onboarding certification — PENDING

A06 reimplementation is **NOT_REQUIRED** because release/phase-2 already has the canonical onboarding core.

Certify:

- A01 sessions;
- A02 tenant profile;
- A03 logo;
- A04 plant metadata/default;
- A05 active-plant safety;
- existing backend onboarding status/resume;
- existing Web/Mobile onboarding resume;
- password reset/session revocation;
- staff/RBAC/plant isolation;
- impacted existing plant-scoped modules.

Do not create a new onboarding state model unless a concrete defect requires the smallest compatible fix.

---

## 5. P2B-05D Production Operations

Existing production create, recipe/version snapshots, material consumption, cost foundations, stock ledger, damage and sales integration are authoritative.

### D00 — Machine/Shift masters — PENDING
Add the smallest plant-scoped Machine and structured Shift masters because these are absent. Preserve history and inactive references.

### D01 — Structured production references — PENDING
Add optional machineId, structured shiftId while retaining legacy shift text, supervisorUserId and plannedQuantity. Reject invalid tenant/plant/inactive references for new production.

### D02 — Material variance / process wastage analytics — PENDING
Expose standard-vs-actual variance without additional stock movement. Keep analytics separate from stock truth.

### D03 — Historical direct production cost extension — PENDING
Extend existing material-cost snapshot only with explicitly linked labour/direct expense where deterministic. Never infer all daily costs.

### D04 — Production reversal engine — PENDING
Transactional reverse with reason; exact compensating stock/ledger effects; no hard delete.

### D05 — Reversal conflict/concurrency hardening — PENDING
Exactly-once reversal; reject unsafe reversal after downstream stock consumption; race/retry safe.

### D06 — Correct Entry flow — PENDING
Correct entry by reversing the original then creating a new corrected production. No silent edit of posted stock-affecting data.

### D07 — Production history/report/alert integration — PENDING
Add useful filters/variance/direct-cost/productivity through existing aggregation. Only actionable alerts.

### D08 — Production final certification — PENDING
Certify create → consumption → cost → reversal and downstream-conflict flows across stock, ledger, sales, labour, audit, notifications and offline creation.

---

## 6. Unified Customer Statement / PDF — residual only

Do not execute the old CS00-CS07 as new feature tasks. Most implementation is already consolidated.

### CS-R01 — Statement security/document hardening — PENDING

Close only known remaining gaps:

- define/enforce one plant/RBAC authority for view/export/share;
- handle tenant-wide/unallocated customer financial records safely;
- reject invalid date ordering;
- verify large-document resource behavior;
- make customer-facing PDF Unicode-safe for non-Latin text;
- review successful-generation audit timing;
- preserve safe HTTP headers/filename behavior;
- no ledger/stock/payment mutation.

### CS-R02 — Statement final parity/regression certification — PENDING

Certify:

- item name, quantity, rate, line amount;
- transport/GST/invoice reference;
- opening/closing/outstanding/advance;
- cancelled/reversed/payment/adjustment history;
- one-page and multi-page output;
- Web exact backend PDF;
- Mobile exact backend PDF/share;
- tenant/plant/BOLA negatives;
- no duplicate client PDF renderer.

---

## 7. P2C-02 WhatsApp / Customer Communication — residual only

Current integration already has the main backend/Web/Mobile sharing implementation.

Order/Challan sharing is not required where those source domains are absent.

### W-R01 — Source-security/document alignment — PENDING

After CS-R01:

- statement/reminder sharing must inherit central statement authorization;
- harden remaining invoice source plant-scope assumptions centrally;
- invoice/statement/receipt documents must use the approved customer-text-safe document path;
- do not create a separate communication authorization model.

### W-R02 — Final communication certification — PENDING

Certify:

credit sale
→ share invoice
→ share statement/reminder
→ receive payment
→ share receipt
→ updated statement

Also verify:

- missing phone;
- zero/advance due;
- reversed payment;
- cancelled invoice;
- Web fallback;
- Mobile native share;
- WhatsApp deep-link fallback;
- truthful delivery wording;
- privacy-safe analytics;
- zero financial/stock side effects.

---

## 8. Final release certification

### REL00 — Scope/evidence closure — PENDING
Every approved active task DONE/NOT_REQUIRED with evidence. Excluded P2C modules must not be reintroduced.

### REL01 — DB/security/integrity certification — PENDING
Forward migrations on populated DB; tenant/plant isolation; stock/ledger/billing/financial integrity.

### REL02 — Combined backend/Web/Mobile regression — PENDING
Combined regression for approved P0, including Notifications and WhatsApp, plus regression of already-delivered P2C-11/P2C-12 behavior touched by the branch.

### REL03 — Production release-candidate review — PENDING
Final production-readiness review before PR from `integration/p0-production-ready` to `release/phase-2`.

---

## 9. Active task count

| Track | Active tasks |
|---|---:|
| Auth/Tenant/Plant/Onboarding | 2 |
| Production Operations | 9 |
| Customer Statement residual | 2 |
| WhatsApp/Customer Communication residual | 2 |
| Final Release Certification | 4 |
| **Total mandatory active** | **19** |

Current state:

- **A05:** VERIFYING / in progress.
- **18 mandatory tasks:** pending after A05 or dependency-gated.
- **Notifications:** implementation + final certification already DONE.
- Curing, referral, promotions, acquisition, adoption, contextual help and customer support: **OUT OF SCOPE**.

## 10. Dependency order

```text
A05 → A07

D00 → D01 → D02/D03 → D04 → D05 → D06/D07 → D08

CS-R01 → CS-R02
CS-R01 → W-R01
CS-R02 + W-R01 → W-R02

A07 + D08 + CS-R02 + W-R02 + Notifications DONE
        → REL00 → REL01/REL02 → REL03
```

Then and only then:

`integration/p0-production-ready → PR → release/phase-2`
