# BrickOps P0 — Per-Task Testing & Verification Matrix

Status: **SUPPORTING VERIFICATION REFERENCE — ACTIVE TASK AUTHORITY IS DOCS 01 + 44**
Execution branch: `integration/p0-production-ready`

> **Cleaned-scope override (2026-09-19):** `01-P0-MASTER-TRACKER.md` is the sole authority for whether a task is active. `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md` is superseded and must not reactivate work. Rows below for historical/removed IDs remain only as test history. Entire Curing, Referral/Promotion/Credits, Adoption, Acquisition, Contextual Help, and Customer Support sections are OUT OF CURRENT P0 SCOPE. Do not execute A06 or historical CS00-CS07/W00-W07 as feature tasks; use this matrix only as verification reference for task IDs that are active in the master tracker.

### Residual/final verification mapping (reference only; master tracker controls active status)

| Active ID | Required tier(s) | Focus |
|---|---|---|
| A05 | T2,T6,T7 | stale active-plant access, inactivation/access-removal, owner/zero-membership, Web/Mobile reselection/session sync |
| A07 | T8 | combined auth/tenant/plant/existing-onboarding certification |
| CS-R01 | T2,T3,T4,T5,T7 | central statement authorization, invalid date order, large documents, Unicode-safe PDF path, HTTP/audit hardening |
| CS-R02 | T5,T7,T8 | itemization/financial regression + exact Web/Mobile server-PDF parity |
| W-R01 | T2,T3,T4,T7 | communication inherits statement/invoice authorization and document hardening |
| W-R02 | T5,T7,T8 | invoice/statement/reminder/receipt end-to-end native share certification |


This file is mandatory for every task. A low-reasoning agent must read the row for the current task ID before editing code.

## 1. Test tiers and exact baseline commands

Run commands from the package directory shown.

### T0 — Documentation / audit-only task
Required:
- inspect branch + HEAD + `git status`;
- verify source evidence (files/commits/PRs/schema/routes/tests);
- review diff contains documentation/evidence only;
- no runtime test required unless the task changed code.

### T1 — Prisma/schema/migration task
From `backend/`:
```bash
npm run prisma:check
npm run prisma:generate
npm run lint
```
Also required:
- inspect generated SQL manually;
- verify migration order after current release migrations;
- test migration on a disposable PostgreSQL database using the project's deployment-safe migration procedure;
- verify existing populated rows remain valid;
- verify expected indexes/unique/FK constraints;
- never edit previously applied migration files.

### T2 — Backend domain/API task
From `backend/`:
```bash
npm run lint
npm run build:compile
```
Then run the smallest relevant automated test(s), e.g.:
```bash
npx tsx --test tests/unit/<focused>.test.ts
npx tsx --test tests/integration/<focused>.test.ts
```
If no focused test exists for new business behavior, add one before marking DONE.

### T3 — Web task
From `frontend/`:
```bash
npx vitest run <focused-test-file>
npm run build
```
If there is no focused test for material business/UI behavior, add one where the current frontend test architecture supports it.

### T4 — Mobile task
From `mobile/`:
```bash
npx tsx --test tests/<focused-test-file>
npm run typecheck
npm run lint
```
At module-final certification:
```bash
npm run verify
```
If newly consolidated tests are not yet part of `test:core`, run them explicitly and update the maintained verification script only when appropriate.

### T5 — Cross-domain regression task
Required:
- relevant T1/T2/T3/T4 checks for every touched layer;
- backend relevant suite(s):
```bash
npm run test:unit
npm run test:integration
npm run test:e2e
```
Use full suites at module-final/final-certification tasks; intermediate tasks may run focused tests plus directly affected regressions.

### T6 — Concurrency/idempotency/transaction task
Required:
- real PostgreSQL integration test, not repository mocks only;
- two concurrent requests/workers;
- retry/replay path;
- forced transaction failure/rollback path where applicable;
- verify exactly-once side effects and no negative/corrupt balances/stock.

### T7 — Security/isolation task
Required negative matrix:
- unauthenticated;
- wrong tenant;
- wrong plant;
- wrong role/permission;
- guessed valid foreign ID (BOLA/IDOR);
- inactive/revoked user/session where applicable;
- invalid/malformed ID/payload.
Verify no sensitive data in error response/logs.

### T8 — Production certification task
Required:
- Prisma/migration readiness;
- backend lint + compile + unit + integration + E2E;
- frontend tests + production build;
- mobile focused tests + `npm run verify`;
- manual mobile-first smoke;
- no hardcoded/fake business data;
- no unresolved P0 defect;
- evidence recorded in tracker.

## 2. Universal rules for every code task

Every code task must prove:
1. positive/happy path;
2. negative validation path;
3. authorization/isolation path if data is tenant/plant/user scoped;
4. retry/idempotency path if operation can be retried;
5. regression of the immediately affected existing flow;
6. no unrelated DB mutation;
7. no hardcoded business data;
8. Web/Mobile parity where both surfaces are in scope.

A task cannot be DONE with “build passes” only when it changes business behavior.

## 3. Consolidation tasks

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| INT-00 | T0 | Branch exists exactly from recorded `release/phase-2` SHA; no code delta at creation. |
| INT-01 | T0 | Every required P0 doc exists; all docs point to integration branch; no conflicting branch instructions. |
| INT-02 | T0 | Recompare every historical P0 branch; record SHA/ahead/behind/unique files/overlap/risk. |
| INT-03 | T2,T3,T5,T7 | Statement unit/integration/E2E + frontend customer API/build; inspect merge diff and auth scope. |
| INT-04 | T2,T7 | Server renderer/export authority, Web/Mobile endpoint compatibility, large export not page-truncated. |
| INT-05 | T1,T2,T3,T4,T5,T7 | Notification migrations + notification tests + touched sales/payment/production/cashier/labour/subscription regression + Web/Mobile compilation. |
| INT-06 | T2,T6,T7 | Provider failure cannot rollback domain transaction; dedupe; current targeting; no duplicate hooks. |
| INT-07 | T2,T3,T4,T5,T7 | Customer-communication/receipt/Web/Mobile share tests + customer statement/sales/payment regression. |
| INT-08 | T2,T3,T4,T7 | Invoice/statement/receipt/reminder truth, missing provider fallback, no false delivery status, share authorization. |
| INT-09 | T2,T3,T5,T7 | Focused P2C-11 plan/usage/quota/platform-admin regression; confirm current intended quota policy. |
| INT-10 | T2,T3,T4,T5,T7 | P2C-12 plant responsibility/owner monitoring/financial completeness regressions. |
| INT-11 | T0 | Search branches/PRs/commits for every tracked P0 identifier; record additional unique source or NONE. |
| INT-12 | T1,T2,T3,T4,T5,T7 | Combined consolidated baseline: migrations, backend, Web, Mobile, statement, notification, communication, sales/payment/production/subscription. |
| INT-13 | T0 | All INT evidence complete; no unresolved merge defect; clean authoritative branch; declare baseline ready. |

## 4. Notifications P2A-05

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| N00 | T0,T2,T3,T4 | Evidence-backed PRESENT/PARTIAL/MISSING matrix on consolidated implementation; existing notification tests pass. |
| N01 | T1,T2,T6,T7 | List/unread/read/unread-all/preferences/device registration; tenant/plant BOLA; dedupe concurrency; deactivated recipients; indexed unread query. |
| N02 | T3,T7 | Bell count, center pagination, mark all, deep-link navigation, SSE reconnect/fallback, loading/empty/error, keyboard/accessibility; unauthorized deep link fails server-side. |
| N03 | T4,T7 | Permission denied, device token register/de-dupe/remove, invalid token, foreground/background/tap, logout cleanup, deep-link unauthorized/deleted record. |
| N04 | T1,T2,T6,T7 | Domain tx + outbox atomicity, rollback removes outbox, stable dedupe key, no secret payload, retry creates one event. |
| N05 | T1,T2,T6,T7 | Delivery success, transient failure→retry→success, permanent failure, disabled provider, concurrent worker claim, stale cancellation, masked destination/log safety. |
| N06 | T2,T6,T7 | Repeated evaluator no duplicate; condition clear/reoccur; stale suppression; timezone boundary; bounded query; no-recipient path. |
| N07 | T8 | Full notification policy/targeting/dedupe/retry/API/provider-outage/worker-concurrency/Web/Mobile E2E and regression. |

## 5. P2B-05A Auth / Tenant / Plant / Onboarding

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| A00 | T0,T2 | Current endpoints/schema/tests mapped PRESENT/PARTIAL/MISSING; password recovery and responsible-user semantics not duplicated. |
| A01 | T2,T6,T7 | Own sessions list; revoke current/other-own/revoke-others; cannot revoke another user; revoked refresh fails; refresh-vs-revoke race; deactivated user. |
| A02 | T1,T2,T3,T4,T7 | Partial profile update, legacy null fields, invalid timezone/locale/GST, tenant BOLA, historical invoices unchanged. |
| A03 | T1,T2,T3,T4,T7 | Valid image, invalid MIME, oversized content, replacement/delete, storage failure, tenant BOLA, invoice/logo fetch graceful fallback. |
| A04 | T1,T2,T6,T7 | Coordinate validation, same-tenant responsible user, concurrent default selection, inactive default rejection/fallback, old plants remain valid. |
| A05 | T2,T6,T7 | Access removed mid-session, inactive active plant, zero memberships, owner behavior, offline/stale token path, no silent cross-plant fallback. |
| A06 | T1,T2,T3,T4,T6,T7 | Fresh tenant, partial resume, legacy completed tenant, concurrent step completion, optional opening balance skipped, no subscription-state duplication. |
| A07 | T8 | Registration→plant→profile/logo→staff→access removal→password reset→old session revoked→onboarding preserved; regress existing plant-scoped modules. |

## 6. P2B-05D Production Completion

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| D00 | T1,T2,T7 | Machine/Shift CRUD/inactivate, duplicate name, tenant/plant BOLA, referenced inactive history, populated DB migration. |
| D01 | T1,T2,T3,T4,T7 | Legacy production unchanged; valid structured refs; cross-tenant/plant refs rejected; inactive new refs rejected; historical inactive refs readable. |
| D02 | T2,T6,T7 | Positive/negative/zero variance, zero standard=N/A, override path, no extra stock ledger movement, aggregate query bounded. |
| D03 | T1,T2,T6,T7 | Rate changes after posting do not change history; linked vs unlinked labour/expense; zero output; legacy snapshot policy; no fabricated cost. |
| D04 | T1,T2,T6,T7 | Simple reversal restores exact raw stock and removes finished increment once; unauthorized/BOLA/already reversed; forced rollback atomic. |
| D05 | T2,T6,T7 | Sale/damage/adjustment conflict; two reversals; sale-vs-reversal race; retry; no negative stock; exact conflict code. |
| D06 | T2,T3,T4,T7 | Reverse action permission; reason required; conflict UX; prefilled new record with new idempotency key; offline reversal blocked; original remains immutable. |
| D07 | T2,T3,T4,T5,T7 | Filters machine/shift/supervisor/status/override; inactive refs; variance/cost/productivity scope; dashboard aggregation; notification dedupe/no spam. |
| D08 | T8,T6 | Full production E2Es including successful reversal and downstream-stock conflict; recipe/material/finished/damage/sales/labour/audit/offline regression. |

## 7. Unified Customer Statement/PDF

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| CS00 | T0,T2 | Integrated source authority mapped; existing PDF/export tests pass; no historical-branch remerge. |
| CS01 | T2,T7 | Mixed sale/payment/adjustment/advance; multiple products; qty/rate/line amount; transport; material resale; date range; legacy records; no duplicate ledger math. |
| CS02 | T2 | One-page + multi-page PDFs; long names/notes; Unicode; page breaks; no NaN/undefined; plant identity; no BrickOps/JASIQ branding unless approved. |
| CS03 | T2,T6,T7 | BOLA, role/plant scope, invalid dates/UUID, empty statement, large statement, safe filename/headers/no-store, export not truncated, bounded queries. |
| CS04 | T3,T7 | Same server endpoint, active date filters, download filename, blob cleanup, print popup blocked/error, no browser-side financial calculation. |
| CS05 | T4,T7 | Same server endpoint, auth refresh, download/share failure, large file, offline message, same period semantics. |
| CS06 | T2,T3,T4,T5 | Opening/closing/outstanding/advance, itemization, transport, GST/non-GST snapshots, reversed/cancelled policy, zero mutation of ledger/stock. |
| CS07 | T8 | Backend statement suites + Web build/tests + Mobile checks + manual one/multi-page visual PDF review + security review. |

## 8. P2C-01 Curing & Ready Stock

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| C01-00 | T0,T2 | P2B-05D reversal contract present; current finished-stock movement/invariants documented. |
| C01-01 | T1,T2,T3,T4,T7 | Existing product default immediate-ready; enable/disable; negative days rejected; config change affects future only; legacy rows safe. |
| C01-02 | T1,T2 | CuringLot migration, unique production, indexes, Decimal policy, existing history untouched. |
| C01-03 | T2,T6,T7 | Enabled production creates one lot/no ready increment; disabled preserves old behavior; offline retry produces one lot. |
| C01-04 | T2,T6,T7 | Due lot ready exactly once; two workers; worker+manual race; timezone business date; ledger/audit once. |
| C01-05 | T2,T6,T7 | Extend only CURING; loss <= remaining; repeated loss/extend rules; reason/audit; no ready-stock deduction. |
| C01-06 | T2,T6,T7 | Reverse CURING cancels lot; reverse READY follows stock conflict; sale cannot use curing; reversal/readiness race. |
| C01-07 | T3,T4,T7 | Ready/Under Curing/Total display; sale availability uses Ready; actions permission/loading/error; write actions online-only. |
| C01-08 | T8,T6 | 7-day curing E2E → no sale → ready once → sale; Production/Recipe/Stock/Damage/Sales/Audit/Offline regression. |

## 9. P2C-02 WhatsApp / Customer Communication

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| W00 | T0,T2,T3,T4 | Integrated communication baseline map; existing backend/Web/Mobile tests pass. |
| W01 | T2,T7 | Server validates entity ownership; templates bounded/localized; no arbitrary send; no financial recalculation. |
| W02 | T2,T3,T4,T7 | Invoice share valid/unauthorized/missing phone/cancelled invoice; native share works without provider; no delivered claim. |
| W03 | T2,T3,T4,T7 | Unified PDF/date range reused; no second renderer; Web download/mobile local share; statement permissions enforced. |
| W04 | T2,T3,T4,T7 | Real payment receipt; reversed payment; current remaining balance; due/zero due/advance reminder; editable preview. |
| W05 | T0,T2,T7 | If order/challan absent, NOT_REQUIRED evidence; if present, owning DTO only and authorization tested. |
| W06 | T2,T3,T4,T7 | Phone normalization, manual contact, expired/signed link, provider disabled, analytics contains no PII/amount/document content. |
| W07 | T8 | Sale→invoice share→statement→reminder→payment→receipt→new statement; Unicode/repeated share/tenant+plant permission negatives. |

## 10. P2C-03 Referral / Promotions / Credits

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| R03-00 | T0,T2 | Billing/payment/public registration authority documented from consolidated code. |
| R03-01 | T1,T2,T7 | Unique referral identity/rules/effective dates; platform-admin mutation only; overlapping/effective rule validation. |
| R03-02 | T1,T2,T6,T7 | Valid/invalid/self/duplicate code; one bind under registration retry; referrer cannot be changed casually. |
| R03-03 | T2,T6,T7 | Verified payment only; annual/monthly qualification; settlement delay; refund/reversal/dispute; webhook+reconciliation exactly once. |
| R03-04 | T1,T2,T6,T7 | Credit issue/reverse/expire; exact remaining balance; unique source event; no expiry-date hack. |
| R03-05 | T2,T6,T7 | Full/partial credit, zero payable, provider payable remainder, concurrent checkout, retry, historical invoice immutable. |
| R03-06 | T1,T2,T6,T7 | Valid/expired/disabled/ineligible promo, per-tenant/global max, checkout revalidation, deterministic no-unapproved stacking. |
| R03-07 | T2,T3,T4,T7 | Referral link/copy/share, status privacy, no referred billing detail, missing WhatsApp integration fallback. |
| R03-08 | T2,T3,T7 | Admin rules/promos/referral search, privileged adjustment actor+reason, anti-abuse basics, support-admin read-only policy. |
| R03-09 | T8,T6 | Referral registration→qualifying paid lifecycle→one reward→future renewal credit; billing/subscription regression. |

## 11. P2C-05 Adoption

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| AD05-00 | T0,T2 | Canonical P2B-05A onboarding and P2A-02 subscription contracts proven present. |
| AD05-01 | T1,T2,T7 | Projection defaults/migration; tenant isolation; projection not entitlement authority. |
| AD05-02 | T1,T2,T6 | First-achieved timestamps exactly once; rebuild/legacy behavior; no copied transaction payloads. |
| AD05-03 | T2,T6,T7 | Purchase/production/sale/payment hooks; retry idempotency; projection failure cannot rollback domain tx. |
| AD05-04 | T2,T6,T7 | Setup+real operation activates; login/page view does not; concurrent first ops one activatedAt. |
| AD05-05 | T2,T6 | Inactivity threshold, return retains activatedAt, reconciliation repairs stale projection, subscription unaffected. |
| AD05-06 | T2,T3,T4,T7 | /adoption/me only own tenant; correct next-step UX; no client activation write endpoint. |
| AD05-07 | T2,T3,T7 | Platform filters; safe metadata only; trial extension remains P2A-02 authority. |
| AD05-08 | T8,T6 | Register→setup→first real operation→activated→paid E2E; BOLA/concurrency/reconciliation/reset regression. |

## 12. P2C-04 Acquisition

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| AC04-00 | T0,T2 | Referral/adoption contracts and public registration handoff proven present. |
| AC04-01 | T1,T2,T7 | One acquisition/tenant, enum/link constraints, sanitized metadata bounds, migration safe. |
| AC04-02 | T2,T6,T7 | UTM sanitize, validated codes, registration retry one record, analytics outage does not block registration, browser paid/activated ignored. |
| AC04-03 | T1,T2,T3,T7 | Campaign CRUD/status/date/code uniqueness/admin permission; no fake spend/ROI. |
| AC04-04 | T1,T2,T3,T7 | Partner code validation, referral+partner precedence, no partner tenant access/login. |
| AC04-05 | T2,T6,T7 | Activation from P2C-05, paid from verified billing; event retry; later visit does not overwrite original source. |
| AC04-06 | T1,T2,T6,T7 | If required: unique conversion reward, approval/payment audit; if not required, NOT_REQUIRED evidence. |
| AC04-07 | T2,T3,T7 | DB-side grouped report, date/source/campaign/partner/referral filters, no operational data, audited correction race. |
| AC04-08 | T8,T6 | Campaign/partner link→register→activate→pay→report; sanitation, invalid code, retry, analytics outage regression. |

## 13. Minimum P2C-07 Help prerequisite

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| H07-00 | T2,T3,T4,T7 | Registry schema/typing, locale fallback, version gating, approved media URL validation, no executable HTML. |
| H07-01 | T0,T3,T4 | Required core topics exist, user-facing only, no internal security/PRD data, content review for current behavior. |
| H07-02 | T3,T4 | Modal/sheet preserves unsaved form, offline bundled text, missing topic fallback, back/navigation behavior. |
| H07-03 | T2,T7 | Typed lookup by code/version/locale, no arbitrary retrieval, no tenant/business data, no raw Confluence implementation content. |
| H07-04 | T5 | Web/Mobile help regression, offline/fallback/version/content-safety checks; explicitly mark only minimum prerequisite complete. |

## 14. P2C-10 Customer Support

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| SUP10-00 | T0,T2,T7 | Trust boundaries/roles/storage/notification interface documented and match current code. |
| SUP10-01 | T1,T2,T6,T7 | Ticket create/status lifecycle/resolution note/no hard delete, tenant BOLA, concurrent status update/audit. |
| SUP10-02 | T1,T2,T6,T7 | Append messages, sender type, own-ticket access, support authorization, unread behavior, retry no duplicate message. |
| SUP10-03 | T1,T2,T6,T7 | MIME/size/spoofed extension/malicious file, private storage, signed access, BOLA, replace/delete policy, storage failure, EXIF handling. |
| SUP10-04 | T2,T7 | Every safe diagnostic tool auth-scoped; no customer/vendor ledger/raw payload/token/log dump; malformed model IDs cannot escape scope. |
| SUP10-05 | T2,T6,T7 | Approved knowledge only, narrow tools, uncertainty escalation, no hidden reasoning storage, prompt/tool tenant-ID attack, provider failure. |
| SUP10-06 | T2,T6,T7 | AI→human escalation preserves summary/transcript, correct assignment, no customer repetition requirement, no cross-tenant transcript. |
| SUP10-07 | T2,T6,T7 | Reply notification exactly once, provider outage preserves support message, realtime reconnect/poll fallback, no duplicate notification spam. |
| SUP10-08 | T1,T2,T6,T7 | ASAP/scheduled callback, timezone, secure phone, status lifecycle, duplicate request/race, no false SLA. |
| SUP10-09 | T2,T3,T4,T7 | Explicit consent, authorized provider/session, start/end audit, no silent remote control; or explicit NOT_REQUIRED decision evidence. |
| SUP10-10 | T3,T4,T7 | Help→AI→human→callback UX, ticket list/detail, attachment, loading/empty/error/offline, no internal docs exposed. |
| SUP10-11 | T2,T3,T6,T7 | Admin search/assign/severity/status, no raw SQL/browser, privileged access reason/audit/consent, retention enforcement. |
| SUP10-12 | T8,T6,T7 | Full help→AI→ticket→human→attachment→notification→callback→resolve E2E + malicious file/BOLA/provider outage/privacy regression. |

## 15. Already-delivered P0 evidence

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| P2C-11 | T5,T7 | Plan authority = usage display = platform admin = current enforcement policy; retry/concurrency quota regression; no duplicate implementation. |
| P2C-12 | T2,T3,T4,T5,T6,T7 | Responsibility scope + P2C-12.2 multi-plant creation: five-plant backend scenario, atomic plan-limit rejection/no partial data, creator UserPlant, PLANT_CREATED audit, Owner Web Add Plant/validation, Mobile Owner Control Add Plant/offline blocking, active-plant selection, responsibility assignment, all-plant monitoring, plant isolation, financial completeness/profitability; no duplicate implementation. |

## 16. Final certification

| Task | Required tier(s) | Required focused verification |
|---|---|---|
| REL00 | T0 | Every required tracker row DONE/NOT_REQUIRED with commit/test evidence; all required feature work actually on integration branch. |
| REL01 | T1,T6,T7,T8 | Production-like PostgreSQL migration chain, BOLA matrix, role/session, stock, billing/credit, audit, support/privacy, notification isolation. |
| REL02 | T8,T6,T7 | Combined backend unit/integration/E2E, Web tests/build, Mobile verify, all P0 cross-domain journeys. |
| REL03 | T8 | Manual mobile-first smoke with representative roles/two plants, env/config/provider-disabled checks, no fake data, known limitations reviewed. |

## 17. Evidence format to paste into tracker

```text
Task:
Implementation commits:
Migration:
Focused tests:
Regression tests:
Static/build checks:
Security/isolation checks:
Concurrency/idempotency checks:
Manual verification:
Result: PASS | FAIL
Known limitations: NONE | ...
```

If any mandatory row is not applicable, the agent must state why with code evidence; it may not silently skip it.

## 18. Current execution-mode override

For this P0 program, **do not trigger CI or GitHub Actions/workflows**. Treat the tier commands above as the local-QA test plan and coverage specification, not as CI gates for ChatGPT-led execution.

ChatGPT-led task completion uses manual expert source review against each matrix row: inspect implementation, existing tests, authorization, transactions, data invariants, Web/Mobile parity and failure handling; fix issues found; record manual evidence. A later local tester may execute the listed commands separately.
