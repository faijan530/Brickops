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
| Auth / Tenant / Plant / Onboarding | **DONE — A01-A05 + A07 certified; A06 NOT_REQUIRED** |
| Production Operations | **DONE — D00-D08 certified** |
| Customer Statement / PDF | **DONE — CS-R01-CS-R02 certified** |
| WhatsApp / Customer Communication | **DONE — W-R01-W-R02 certified** |
| Final release certification | **REL00 DONE; REL01 VERIFYING; REL02 DONE; REL03 READY / blocked only by REL01** |

### Remaining mandatory count

- **2 release-gate statuses remain open**
- **REL01:** VERIFYING — static PASS; populated DB rehearsal OPEN
- **REL03:** READY — source/code/evidence RC review PASS; final closure blocked only by REL01

All product implementation and REL02 Backend/Web/Mobile regression work is DONE.

REL02 certification:
`62-REL02-COMBINED-BACKEND-WEB-MOBILE-REGRESSION-CERTIFICATION.md`

REL03 RC review:
`63-REL03-PRODUCTION-RC-REVIEW.md`

**Only remaining merge blocker:** execute the 14 forward migrations against an isolated populated BrickOps database clone/branch and validate the migrated state.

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
| A05 | Active-plant invalidation/reselection/access-removal safety | DONE |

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
**Status: DONE**

Certified in:
`45-A05-ACTIVE-PLANT-SAFETY-CERTIFICATION.md`

Key result:
- stale/inactive plant context fails closed;
- explicit reselection is required after invalidation;
- Mobile uses canonical server session plant state;
- offline queued writes to revoked plants are blocked before dispatch.

## A07 — Final Auth / Tenant / Plant / Existing-Onboarding Certification
**Status: DONE**

Certified in:
`46-A07-AUTH-TENANT-PLANT-ONBOARDING-CERTIFICATION.md`

Result: Auth/Tenant/Plant/existing-Onboarding implementation workstream is closed. No new onboarding state machine was introduced.

---

# 5. PRODUCTION OPERATIONS — D00-D08

## D00 — Machine & Shift Masters
**Status: DONE**

Certified in:
`47-D00-PRODUCTION-MACHINE-SHIFT-MASTERS-CERTIFICATION.md`

Result: additive plant-scoped Machine/Shift masters are available with secure list/create/update/inactivate APIs and no hard-delete path.

## D01 — Structured Production References
**Status: DONE**

Certified in:
`48-D01-STRUCTURED-PRODUCTION-REFERENCES-CERTIFICATION.md`

Result: additive Machine/Shift/Supervisor/Planned Quantity references are server-authoritative, snapshotted, Web/Mobile supported, offline-safe and legacy-shift compatible.

## D02 — Material Variance / Process Wastage Analytics
**Status: DONE**

Certified in:
`49-D02-MATERIAL-VARIANCE-CERTIFICATION.md`

Result: bounded DB-aggregated, unit-aware standard-vs-actual variance analytics are available with zero additional stock movement.

## D03 — Historical Direct Production Cost
**Status: DONE**

Certified in:
`50-D03-HISTORICAL-DIRECT-COST-CERTIFICATION.md`

Result: immutable material cost plus explicit linked labour now forms safe partial direct cost; unlinked expenses remain excluded rather than inferred.

## D04 — Production Reversal Engine
**Status: DONE**

Certified in:
`51-D04-PRODUCTION-REVERSAL-CERTIFICATION.md`

Result: atomic immutable reversal restores exact raw stock/value, compensates finished stock/ledgers, audits reason/actor and never hard-deletes Production.

## D05 — Reversal Conflict / Concurrency / Exactly-Once
**Status: DONE**

Certified in:
`52-D05-REVERSAL-CONCURRENCY-CERTIFICATION.md`

Result: downstream consumption fails with explicit stock conflict; reversal/retry and sale-vs-reversal races are lock-safe and exactly-once.

## D06 — Correct Entry Flow
**Status: DONE**

Correction means:
1. reverse incorrect production;
2. create a new corrected production.

No arbitrary edit of posted stock-affecting production.

Web/Mobile must use the same rule.

## D07 — Production History / Reports / Operational Visibility
**Status: DONE**

Certified in:
`54-D07-PRODUCTION-OPERATIONS-INTEGRATION-CERTIFICATION.md`

Result: server-side Production history filtering, historical inactive references, variance/direct-cost/productivity reports, existing dashboard integration, Web/Mobile filters and actionable reversal/correction notifications are certified.

## D08 — Production Final Certification
**Status: DONE**

Certified in:
`55-D08-PRODUCTION-FINAL-CERTIFICATION.md`

Result: integrated Production create/consumption/stock/cost/variance/reversal/conflict/correction/report/notification/offline/security/concurrency behavior is certified at the approved manual/static level, with final combined executable regression retained in REL02.

---

# 6. CUSTOMER STATEMENT / PDF — RESIDUAL ONLY

## CS-R01 — Statement Security & Document Hardening
**Status: DONE**

Certified in:
`56-CS-R01-STATEMENT-SECURITY-DOCUMENT-HARDENING-CERTIFICATION.md`

Result: statement view/PDF/share/reminder now share one central tenant/Plant authority, fail closed for misleading partial balances, enforce date/resource/document safety, and preserve financial/stock truth.

Unicode note: current Type1 PDF renderer uses a deterministic `[U+XXXX]` no-corruption fallback for unsupported scripts; native non-Latin glyph rendering is not claimed.

## CS-R02 — Final Statement Certification
**Status: DONE**

Certified in:
`57-CS-R02-UNIFIED-CUSTOMER-STATEMENT-FINAL-CERTIFICATION.md`

Result: statement financial semantics, itemized invoice data, cancellation/reversal history, GST, due/advance separation, one/multi-page PDF, Web/Mobile backend parity and zero-side-effect behavior are certified.

---

# 7. WHATSAPP / CUSTOMER COMMUNICATION — RESIDUAL ONLY

## W-R01 — Source Security & Document Alignment
**Status: DONE**

Certified in:
`58-W-R01-CUSTOMER-COMMUNICATION-SOURCE-SECURITY-CERTIFICATION.md`

Result: Statement/Reminder/Invoice/Receipt sharing now inherits authoritative source authorization; Invoice uses canonical Plant scope; unallocated non-Owner receipts fail closed; Statement/Invoice/Receipt share one safe PDF text path.

## W-R02 — Final WhatsApp / Native Share Certification
**Status: DONE**

Certified in:
`59-W-R02-WHATSAPP-NATIVE-SHARE-FINAL-CERTIFICATION.md`

Result: invoice/statement/reminder/receipt native sharing, Web/Mobile fallbacks, editable messages, missing/invalid phone handling, reversal/cancellation truthfulness, privacy-safe audit and zero financial/stock share side effects are certified.

Order/Challan remain intentionally unavailable while their source domains are outside approved scope.

---

# 8. FINAL RELEASE CERTIFICATION

## REL00 — Scope & Evidence Closure
**Status: DONE**

Confirm every approved task is DONE/NOT_REQUIRED with committed evidence.

No excluded module may be reintroduced as a release blocker.

## REL01 — Database / Security / Integrity Certification
**Status: VERIFYING — static PASS; populated DB rehearsal OPEN**

Static review recorded in:
`61-REL01-DATABASE-SECURITY-INTEGRITY-CERTIFICATION.md`

Static migration, tenant/Plant security, stock/financial integrity, Production reversal and touched billing/subscription review: PASS.

Remaining before REL01 can close:
- execute the 14 forward migrations against an isolated populated BrickOps database clone/branch and verify the migrated populated state.

The connected Neon workspace available in this session does not expose the BrickOps project, so this execution is not falsely claimed as complete.

## REL02 — Combined Backend / Web / Mobile Regression
**Status: DONE**

Certified in:
`62-REL02-COMBINED-BACKEND-WEB-MOBILE-REGRESSION-CERTIFICATION.md`

Result:
- combined Backend/Web/Mobile manual/static regression PASS;
- final Plant reselection/offline recovery defects fixed;
- customer financial Plant-scope exposure fixed;
- Web/Mobile customer/sales mutation UI aligned to backend RBAC;
- fake Mobile GST fallback data removed;
- focused Backend/Mobile/Web regression evidence committed/registered;
- no unresolved P0 code defect found in the final REL02 review.

No CI or GitHub workflow changes were used.

## REL03 — Release Candidate Review
**Status: READY — source/code/evidence review PASS; final closure blocked only by REL01 populated-database migration rehearsal**

Reviewed in:
`63-REL03-PRODUCTION-RC-REVIEW.md`

Current result:
- Backend review PASS;
- Web review PASS;
- Mobile review PASS;
- branch 0 behind `release/phase-2`;
- exactly 14 forward migrations;
- no GitHub workflow changes;
- no source changes in excluded modules;
- no unresolved P0 code defect found.

Final merge authorization remains blocked only until REL01 populated-DB migration rehearsal passes.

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
- Auth A00-A05 + A07: **7 DONE**
- A06: **NOT_REQUIRED / covered by existing release onboarding**
- Statement main integration: **DONE**
- WhatsApp main integration: **DONE**
- Consolidation INT-00…INT-13: **DONE**

## Remaining mandatory tasks

| Area | IDs | Count |
|---|---|---:|

| Final release | REL01-REL03 | 3 |
| **TOTAL REMAINING** |  | **3** |

---

# 10. Execution Order

```text
CURRENT
REL02

PARALLEL OPEN GATE
REL01 populated DB rehearsal

FINAL RELEASE
REL01 + REL02 → REL03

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
