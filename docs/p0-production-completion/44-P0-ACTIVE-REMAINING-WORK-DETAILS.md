# BrickOps — Authoritative Active P0 Remaining Work Details

Status: **ACTIVE**  
Branch: `integration/p0-production-ready`  
Release baseline: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Cleanup evidence: `43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md`

## 1. Authority

This is the **only active detailed execution catalogue** for the remaining P0 program.

Older task catalogues under `docs/p0-production-completion/02-12*` are retained as historical/source PRD-DLD material. They may explain domain intent, but **do not execute an old task ID unless it appears below**.

Never rebuild functionality merely because an old catalogue contains a task for it.

## 2. Global execution rules

For every active task:

1. Verify current branch and current implementation first.
2. Read the relevant old PRD/DLD section only for domain intent.
3. Implement/fix only the smallest missing gap.
4. Preserve existing DB/ledger/stock/billing/security behavior.
5. Use forward-only safe migrations where schema changes are required.
6. Review backend + Web + Mobile impact where applicable.
7. Manually/static-review as BrickOps architect, QA, Web and Mobile developer.
8. Add or update focused tests/evidence where the task changes behavior.
9. No CI setup and no GitHub workflow changes.
10. Commit each bounded safe change immediately.
11. Update `01-P0-MASTER-TRACKER.md` and evidence before moving on.

## 3. Auth / Tenant / Plant completion

### A05 — Active-plant invalidation/reselection safety — VERIFYING

Implementation is substantially present. Do **not** rebuild it.

Remaining work:

- verify stale `activePlantId` cannot authorize access after membership removal;
- verify inactive plant cannot remain operational context;
- verify owner all-plant semantics remain explicit;
- verify non-owner with zero memberships has no global access;
- verify Web explicit reselection works after invalidation;
- verify Mobile refresh/session synchronization clears or replaces invalid context only according to server authority;
- verify offline/stale mobile state cannot write to inaccessible plant;
- record focused security/regression evidence and fix only concrete defects.

Exit: certification/evidence committed; no stale-plant authorization gap.

### A07 — Auth/Tenant/Plant/Onboarding final certification — PENDING

A06 reimplementation is **not required** because release/phase-2 already has canonical persisted onboarding status and status-driven Web/Mobile resume.

Certify:

- A01 sessions;
- A02 business profile;
- A03 logo;
- A04 plant metadata/default;
- A05 active-plant safety;
- existing release onboarding status/resume;
- password reset/session revocation;
- staff/RBAC and plant isolation;
- Web/Mobile happy/negative paths.

Do not introduce a new onboarding state model unless a concrete defect proves it necessary.

---

## 4. P2B-05D Production Operations completion

Release already has production create, recipe/version snapshots, material consumption, cost preview/snapshot foundations, stock ledger and damage/sales integration. Preserve them.

### D00 — Machine/Shift masters — PENDING
Machine and structured Shift models are absent. Add smallest plant-scoped active/inactive masters with history-safe references. Verify tenant/plant isolation, duplicates, inactive behavior and populated-DB migration.

### D01 — Structured production references — PENDING
Add optional machineId, shiftId while preserving legacy free-text shift, supervisorUserId and plannedQuantity. Validate same tenant/plant and active references for new entries; historical inactive refs remain readable.

### D02 — Material variance/process wastage analytics — PENDING
Expose standard-vs-actual variance without duplicate stock movements. Process wastage remains analytics-only unless an explicitly approved stock rule exists. Verify positive/negative/zero/N/A and override cases.

### D03 — Historical direct production cost extension — PENDING
Extend existing material-cost snapshot only with explicitly linked labour/direct expense where deterministic. Never infer all daily labour/expense. Preserve historical snapshots after later rate changes.

### D04 — Production reversal engine — PENDING
Transactional reverse with reason; restore exact raw consumption, compensate finished stock/ledgers, audit, mark reversed. Never hard-delete posted production.

### D05 — Reversal conflict/concurrency hardening — PENDING
Exactly-once reversal; reject when downstream consumption makes reversal unsafe; prevent negative stock/races/retry duplication.

### D06 — Correct Entry flow — PENDING
Correction = reverse original then create a new corrected production. Online-only; no silent PATCH of posted stock-affecting values.

### D07 — Production history/report/alert integration — PENDING
Add filters/variance/direct-cost/productivity views through existing aggregation layers. Only actionable alerts; no alert spam.

### D08 — Production final certification — PENDING
Certify create → consumption → cost → reversal and downstream-conflict flows across stock, ledger, sales, labour, audit, notifications and offline create.

---

## 5. Unified Customer Statement/PDF — residual work only

The feature already exists and current integration already has authoritative export, itemization, transport/GST, multi-page PDF, Web and Mobile server-PDF parity. **Do not execute old CS00-CS07 as feature tasks.**

### CS-R01 — Statement security/document hardening — PENDING

Close only known remaining gaps:

- define/enforce one plant/RBAC authority for statement view/export/share, including tenant-wide/unallocated customer financial records;
- reject invalid date ordering;
- verify large-document resource behavior;
- fix reliable non-Latin Unicode rendering for customer-facing PDFs using one production-safe document approach;
- review successful-generation audit timing;
- preserve no-store/nosniff/safe filename behavior;
- no ledger/stock/payment mutation.

### CS-R02 — Statement final parity/regression certification — PENDING

Certify:

- item name, quantity, rate, amount, transport, GST and invoice reference;
- opening/closing/outstanding/advance semantics;
- cancelled/reversed/payment/adjustment history;
- one-page + multi-page documents;
- Web uses exact backend PDF;
- Mobile uses exact backend PDF/share path;
- decide/document Mobile server filename and date-filter behavior without creating another renderer;
- tenant/plant/BOLA negatives.

---

## 6. P2C-01 Curing & Ready-to-Sell Stock

Hard dependency: D08.

C01-00 gate task is removed; dependency is represented here.

### C01-01 — Product curing configuration — PENDING
Add curingEnabled/default false and curingDays/default 0. Existing tenants stay immediate-ready. Future production only.

### C01-02 — CuringLot schema — PENDING
Add tenant/plant/production/product lot snapshot, produced/loss/to-ready qty, expected/actual ready, status and note. unique(productionId); safe indexes.

### C01-03 — Production posting integration — PENDING
Curing-disabled keeps current ready-stock behavior. Curing-enabled creates exactly one lot and defers ready-stock increment.

### C01-04 — Mark Ready engine — PENDING
Single transactional auto/manual readiness service; exactly-once ready stock + ledger/audit; bounded evaluator.

### C01-05 — Extend date & curing loss — PENDING
Online-only; reason/audit; loss reduces future-ready qty only.

### C01-06 — Reversal/sales safety — PENDING
CURING reversal cancels lot; READY reversal follows D05; sale validates ready stock only; race-safe.

### C01-07 — Web/Mobile UX — PENDING
Ready / Under Curing / Total Physical; list/detail/actions using same APIs; write actions online-only.

### C01-08 — Final certification — PENDING
7-day configured product → production → under curing → cannot sell → mark ready once → sale. Regress production, stock, damage, sales, audit, offline, notifications.

---

## 7. P2C-02 Customer Communication — residual work only

Current integration already implements invoice/statement/reminder/receipt native sharing across Web/Mobile. W00-W06 are not new implementation tasks.

Order/Challan sharing (old W05) is **NOT_REQUIRED** while its owning source domains are absent.

### W-R01 — Shared source-security/document alignment — PENDING
After CS-R01, ensure statement/reminder sharing inherits the same source authorization. Harden remaining InvoiceService plant-scope assumptions centrally. Payment receipt/invoice/statement PDFs must use the approved Unicode-safe document path where customer text may be non-Latin. No independent communication authorization model.

### W-R02 — Communication final certification — PENDING
E2E credit sale → invoice share → statement/reminder → payment → receipt → updated statement. Verify missing phone, zero/advance due, reversed payment, cancelled invoice, Web fallback, Mobile share, truthful delivery wording, privacy-safe analytics and zero financial side effects.

---

## 8. P2C-03 Referral Rewards / Promotions / Subscription Credits

R03-00 gate task is removed.

### R03-01 — Referral identity/rules — PENDING
Stable tenant referral code + effective-dated platform-admin rules. No hard-coded reward accounting.

### R03-02 — Referral capture/binding — PENDING
Validate server-side and bind referred tenant once. Handle invalid/self/duplicate/retry safely.

### R03-03 — Qualification projection — PENDING
Only verified billing/reconciliation events qualify; refund/reversal/dispute policy; exactly-once processing.

### R03-04 — SubscriptionCredit ledger — PENDING
Immutable/auditable credit with original/remaining/status/source/expiry. Do not mutate subscription expiry as credit accounting.

### R03-05 — Billing credit consumption — PENDING
Separate credit from invoice total/provider payable; partial/concurrent consumption exact; no historical invoice rewrite.

### R03-06 — Promotions — PENDING
Simple validated promotion/code with dates, eligibility, redemption limits and deterministic stacking.

### R03-07 — Tenant Refer & Earn UX — PENDING
Referral link/copy/share + safe status. No referred-tenant private billing detail.

### R03-08 — Platform Admin + anti-abuse — PENDING
Rules/promos/referrals/credits admin with actor/reason; self/duplicate/unverified basic abuse controls; no MLM tree.

### R03-09 — Final certification — PENDING
Webhook/reconciliation concurrency, reward uniqueness, partial credit, promo expiry race and registration→payment→credit→renewal E2E.

---

## 9. P2C-05 Trial Activation & Adoption

Dependency: A07. AD05-00 gate task is removed.

### AD05-01 — TenantAdoption projection — PENDING
Rebuildable NOT_STARTED/SETTING_UP/ACTIVATED/INACTIVE projection; never entitlement authority.

### AD05-02 — Milestone projection — PENDING
First-achieved setup/operation timestamps; reuse existing onboarding truth rather than duplicating it.

### AD05-03 — Meaningful activity hooks — PENDING
Post-commit idempotent hooks from real business operations; projection failure never rolls back the operation.

### AD05-04 — Activation evaluator — PENDING
Existing canonical setup complete + qualifying real operation activates exactly once. Login/page view is not activation.

### AD05-05 — Inactivity/reconciliation — PENDING
Meaningful-activity threshold and bounded repair/reconciliation; preserve original activatedAt.

### AD05-06 — Tenant setup/next-step UX — PENDING
Shared API/DTO across Web/Mobile; useful next action; clients cannot self-set activation.

### AD05-07 — Platform Admin adoption view — PENDING
State/setup/first operation/last activity/trial context without operational ledger details.

### AD05-08 — Final certification — PENDING
Register trial → setup → real operation → activation; BOLA/concurrency/reconciliation and billing authority regression.

---

## 10. P2C-04 Acquisition Attribution

Dependencies: R03-09 + AD05-08. AC04-00 gate task is removed.

AC04-06 Partner Reward Status is **OPTIONAL / NOT A MANDATORY P0 BLOCKER** unless separately approved.

### AC04-01 — TenantAcquisition schema — PENDING
One original source record per tenant with bounded campaign/partner/referral/promo/UTM metadata.

### AC04-02 — Website capture — PENDING
Carry sanitized UTM/validated codes through registration; analytics failure cannot block registration.

### AC04-03 — Campaign management — PENDING
Simple campaign code/name/channel/date/status/promo/notes; no fabricated spend/ROI.

### AC04-04 — Growth partner attribution — PENDING
Partner identity/code/status/type; deterministic precedence; no tenant data exposure to partner.

### AC04-05 — Activation/paid projection — PENDING
Consume AD05 activation + verified billing first-paid events exactly once; original source remains immutable.

### AC04-07 — Platform Admin reporting — PENDING
DB-side registrations/trials/activation/paid aggregates by source/campaign/partner/referral/date; privileged correction audited.

### AC04-08 — Final certification — PENDING
UTM sanitation, invalid benefit prevention, immutable source, retries, correction race, analytics outage and register→activate→pay→report E2E.

---

## 11. Minimum P2C-07 Contextual Help prerequisite

### H07-00 — Help registry foundation — PENDING
Version-controlled structured topics; no CMS/internal PRD exposure.

### H07-01 — Core support topics — PENDING
Concise reviewed help for auth/onboarding, purchase, production, inventory, sales, payments, vendor, labour, expense/cashier, reports and billing.

### H07-02 — Web/Mobile contextual reader — PENDING
Reusable help surface, no unsaved-form loss, language fallback, offline bundled text, graceful missing topic.

### H07-03 — Safe knowledge lookup — PENDING
Typed internal lookup for Support AI; no arbitrary HTML/scripts/raw Confluence content.

### H07-04 — Final certification — PENDING
Offline text, locale fallback, version gating, form-state safety and no business data leakage.

---

## 12. P2C-10 Customer Support & Assisted Service

Dependencies: N07 DONE + H07-04. SUP10-00 gate task is removed.

SUP10-09 screen sharing/assisted-access provider integration is **OPTIONAL / NOT A MANDATORY P0 BLOCKER** unless explicitly approved for the first release.

### SUP10-01 — SupportRequest domain — PENDING
Auditable ticket lifecycle; public reference; tenant/user/category/severity/source/app metadata; no hard delete.

### SUP10-02 — Support messages — PENDING
Persistent customer/AI/human/system conversation, append-oriented history and proper tenant/support trust boundary.

### SUP10-03 — Secure attachments — PENDING
Private randomized storage, allow-list, MIME/size validation, authorized access, retention; no executables/path exposure.

### SUP10-04 — Safe diagnostic context — PENDING
Typed safe support metadata only; exclude ledgers/raw transactions/secrets/whole logs.

### SUP10-05 — Support AI knowledge/tool boundary — PENDING
Ground on curated help/error/release/known issue data; narrow tools; auth-derived tenant/user; escalate sensitive/low-confidence cases.

### SUP10-06 — Human escalation — PENDING
AI→ticket/transcript/context continuity; assignment/join/leave; no silent impersonation.

### SUP10-07 — Realtime/notification integration — PENDING
Use P2A-05; polling fallback; message persistence independent of provider; dedupe notifications.

### SUP10-08 — Callback requests — PENDING
ASAP/scheduled callback, timezone/status/assignment/outcome; no false SLA or in-app VoIP requirement.

### SUP10-10 — Web/Mobile Support UX — PENDING
Help → AI → human support → callback; ticket list/detail/messages/attachments/offline/error states.

### SUP10-11 — Platform Support Console/security/retention — PENDING
Search/filter/assign/status, safe context only, audited privileged actions, retention/log sanitation.

### SUP10-12 — Final certification — PENDING
Help → AI → escalation → ticket → human reply notification → attachment → callback → resolve; cross-tenant/file/model/log/privacy/load negatives.

---

## 13. Final release certification

### REL00 — Scope/evidence closure — PENDING
Every mandatory active task DONE or explicitly NOT_REQUIRED with evidence. No old/removed task may be silently reintroduced.

### REL01 — DB/security/integrity certification — PENDING
Forward migrations on populated DB; tenant/plant isolation; stock/ledger/billing/financial integrity; no unsafe destructive migration.

### REL02 — Combined backend/Web/Mobile regression — PENDING
Combined manual/static/focused regression including P2C-11/P2C-12 existing release capabilities and all touched domains.

### REL03 — Release-candidate review — PENDING
Final production-readiness review and PR from `integration/p0-production-ready` to `release/phase-2` only after all blockers are closed.

---

## 14. Mandatory active task count

Mandatory active tasks after cleanup:

| Track | Active tasks |
|---|---:|
| Auth/Tenant/Plant | 2 |
| Production Operations | 9 |
| Customer Statement residual | 2 |
| Curing/Ready Stock | 8 |
| Customer Communication residual | 2 |
| Referral/Credits/Promotions | 9 |
| Adoption | 8 |
| Acquisition | 7 |
| Contextual Help | 5 |
| Customer Support | 11 |
| Final Release Certification | 4 |
| **Total** | **67** |

Current state:

- **A05:** VERIFYING / in progress.
- **66 mandatory tasks:** pending after/alongside dependency gates.
- Historical/completed/already-delivered/optional/gate-only work is not included in the 67.
