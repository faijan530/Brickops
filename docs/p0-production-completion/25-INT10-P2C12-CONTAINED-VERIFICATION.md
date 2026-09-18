# INT-10 — P2C-12 Already-Contained Verification

Status: **DONE**  
Verification mode: manual source/ancestry/product/QA review only. No CI/GitHub workflow used. No historical re-merge performed.

## Historical containment

PR #41 — `Feature/p2c 12 multi plant responsibility monitoring`
- feature: `feature/p2c-12-multi-plant-responsibility-monitoring`;
- feature head: `764975b2878affa3f72cd5776718afe76b2ae836`;
- merge commit: `4ffbcc8c42cb0559caf33e72bb856d135ab935b8`.

GitHub compare from the historical feature head to `integration/p0-production-ready`:
- status: `ahead`;
- integration ahead: **287 commits**;
- integration behind: **0 commits**;
- merge base: exactly the P2C-12 feature head.

P2C-12 is therefore already fully contained and must not be re-merged.

## Authoritative requirement checked

Confluence P2C-12 PRD/DLD states:
- `UserPlant` remains the plant-access authority;
- responsibility is not a second authorization model;
- only the account Owner assigns/changes the primary responsible person;
- the assignee is an **active same-tenant user**;
- responsibility creates/reactivates UserPlant access;
- changing/clearing responsibility never silently removes the previous person's plant access;
- Owner gets all-plant monitoring;
- Manager/Accountant remain plant-scoped;
- Supervisor does not receive profitability access;
- profitability is an estimated management view, not statutory P&L.

## Manual current-code verification

### Operational plant scope — PASS

`shared/security/plant-scope.ts`
- Owner may have tenant-wide plant scope;
- non-Owners are restricted to active UserPlant memberships on active plants;
- explicit plant access assertion returns `PLANT_ACCESS_FORBIDDEN`.

### Additional plant creation / plan limit — PASS

`PlantRepository.createPlant()`
- transaction-bound;
- per-tenant advisory lock around plan-limit check;
- canonical SubscriptionAccessService plant limit;
- Plant + creator UserPlant + PLANT_CREATED audit are committed together;
- reactivation also re-checks limit under the same lock.

Mobile Add Plant is:
- Owner-only;
- online-only;
- server plan-limit authoritative;
- does not queue plant creation offline.

### Responsibility / access lifecycle — PASS after one defect fix

Owner-only mutation remains enforced in PlantService.

Assignment:
- validates active same-tenant, non-deleted user;
- creates/reactivates UserPlant;
- preserves previous person's access;
- writes responsibility audit.

Staff lifecycle prevents:
- deactivating a currently responsible person;
- removing required responsible-plant membership before responsibility is cleared/reassigned.

### Activity / accountability — PASS

Activity service:
- Owner sees active tenant plants;
- non-Owner access is membership-scoped;
- cross-plant IDOR is rejected;
- role-aware categories;
- actor/plant/date/category filters;
- response is sanitized and does not expose raw AuditLog old/new JSON.

### Profitability — PASS

Current P2C-12 profitability implementation preserves the PRD accounting semantics:
- net sales revenue excludes GST;
- billed amount and GST are separate;
- collections are separate from revenue;
- purchase spend is informational inventory/cash-flow context and is **not** directly deducted as COGS;
- material-resale COGS uses sale-time cost snapshots;
- finished-brick material COGS is estimated from immutable production cost snapshots;
- labour + active operating expense are deducted once;
- Estimated Operating Profit / margin are clearly management estimates;
- coverage/confidence and warnings disclose incomplete/untrusted costing;
- no sale/stock/ledger write behavior is introduced by the profitability read model.

Existing committed test intent includes deterministic GST/purchase/cost/confidence formula cases, Owner all-plant scope, Manager plant scoping and Supervisor profitability denial. Tests were inspected, not executed.

## Defect found and fixed during INT-10

### Responsible-person role was incorrectly restricted to Owner

The authoritative PRD allows the Owner to assign **any active same-tenant user** as a plant's responsible person.

Current repository code incorrectly required:
`role.name === "Owner"`

That prevented the intended operating model such as:
- Plant A → Rahul;
- Plant B → Imran;
- Plant C → Suresh.

Fix:
- `c7e35a96` — responsible user validation now accepts any active/non-deleted same-tenant user while mutation authority remains Owner-only.
- `43fd163d` — historical test contract corrected: active Manager/Supervisor/Accountant assignees are accepted and UserPlant membership is verified; inactive/deleted/cross-tenant/malformed users remain rejected.
- `b080262f` — Web Plant Control picker no longer filters assignees to Owner role.

Mobile Owner Control already:
- requests `/staff?...status=ACTIVE`;
- passes the full active staff list to the responsibility modal;
- had no Owner-role assignee filter, so no Mobile code change was required.

## Backward compatibility

The defect fix does **not** change:
- who is allowed to assign responsibility (still Owner only);
- UserPlant as authorization authority;
- plan limits;
- active plant/session behavior;
- previous staff access;
- Sale/Purchase/Production/Expense/Labour/Payment writes;
- profitability formulas;
- stock/accounting data.

## Result

**PASS — ALREADY CONTAINED, WITH ONE REQUIREMENT-ALIGNMENT DEFECT FIXED.**

Do not re-merge the P2C-12 historical branch. Continue all work from `integration/p0-production-ready`.
