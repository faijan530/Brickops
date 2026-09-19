# REL02 — Combined Backend / Web / Mobile Regression Certification

Status: **DONE — combined manual/static regression PASS with focused backend/Web/Mobile coverage committed and registered; no CI/GitHub Actions used**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19  
Final review HEAD before certification: `e6976ee01233aa9da1586000ddc609f63bd618ab`

## Execution mode

Per the authoritative verification matrix, ChatGPT-led REL02 completion uses manual expert source review of:

- implementation;
- focused tests;
- authorization;
- transactions/data invariants;
- Web/Mobile parity;
- offline/failure handling.

The matrix explicitly treats local-QA commands as a later executable test plan rather than CI gates for this program.

No CI or GitHub Actions/workflow changes were used.

## Backend regression

### Notifications
N00-N07 certification remains intact.

Registered suites include:
- notifications API/integration;
- outbox;
- delivery/retry;
- evaluators;
- notification E2E.

No REL02 change weakens tenant/Plant targeting, dedupe, read/unread, provider failure handling or truthful delivery semantics.

### Auth / Tenant / Plant / Onboarding
A01-A05 + A07 remain intact; A06 remains NOT_REQUIRED.

REL02 found and fixed Mobile reselection/offline recovery defects:

- global forced Plant reselection state;
- server reselection flag propagation;
- all-route reselection gate;
- post-auth reselection preservation;
- reselection gate clears only after server-confirmed selection;
- offline restart preserves a previously saved valid Plant instead of clearing it solely because network hydration failed.

Commits:
- `bbbf89d7`
- `724cd665`
- `79decf67`
- `9928dbff`
- `f2da54fc`
- `8ab667ac`
- `b5f51968`
- `297de6f0`
- `e9b453bd`
- `25944c9d`
- `e471b02f`

Focused Mobile coverage:
`mobile/tests/auth-access.test.ts`

### Production
D00-D08 certification remains intact.

Registered focused suites cover:
- core Production;
- recipes/auto-consumption;
- Machine/Shift masters;
- structured refs;
- variance;
- direct cost;
- reversal;
- reversal concurrency/conflict;
- Correct Entry;
- D07 reports/dashboard;
- D08 integrated lifecycle;
- finished stock/Production ledger/damage/labour/sales interaction.

No REL02 change replaces stock/material/valuation truth.

### Customer Statement / PDF
CS-R01/CS-R02 remain intact.

REL02 found a broader customer-finance exposure outside the statement endpoint itself:
- customer financial summaries;
- dashboard financial aggregates;
- recent financial activity;
- Mobile customer sync financial payloads.

These could expose full-account financial data to a non-Owner whose Plant scope did not cover the customer's full Sale history.

Remediation:
- centralized authorized financial-customer scope;
- financial summary/detail/list/dashboard filtered by full-account Plant authority;
- Mobile sync financial summaries/recent payments scoped by authenticated user;
- authoritative advance retained in scoped sync;
- customer master directory itself remains tenant-wide so operational/customer lookup behavior is not accidentally broken;
- sync endpoint now binds financial snapshot to authenticated user.

Commits:
- `523915d4`
- `e016112e`
- `e7231b2c`
- `a2849b67`
- `e0749f21`
- `ba7ce690`
- `f9870077`
- `6b6f113b`
- `e0184d32`

Focused integration:
`backend/tests/integration/customer-financial-scope.rel02.integration.test.ts`

Registered:
`32dd55b2`

Coverage includes:
- single-Plant customer allowed;
- inaccessible Plant customer denied;
- multi-Plant customer denied unless full financial scope is authorized;
- payment-only/unverifiable customer fails closed;
- list/dashboard totals contain only authorized financial customers;
- Mobile sync keeps tenant-wide customer directory while restricting financial summaries/recent payments;
- Owner retains full visibility;
- advance amount retained.

### WhatsApp / Customer Communication
W-R01/W-R02 remain intact.

Registered suites cover:
- source authorization;
- real share lifecycle;
- missing/invalid phone;
- zero due/advance;
- reversed payment;
- cancelled invoice;
- privacy-safe audit;
- zero stock/financial mutation.

No Meta API/delivery/read claim was introduced.

### P2C-11 / P2C-12 regression
Existing registered suites remain:
- `plan-usage.p2c11.integration.test.ts`;
- `plan-usage-compatibility.p2c11.integration.test.ts`;
- `multi-plant-responsibility.p2c12.integration.test.ts`;
- `multi-plant-creation.p2c12.integration.test.ts`;
- `dashboard-profitability.p2c12.integration.test.ts`.

REL02 did not reimplement either domain.

## Web review and fixes

REL02 compared visible mutation actions with backend role requirements.

Backend mutation authority:
- Customer create/update/delete: Owner/Manager;
- Customer payment create/reverse: Owner/Manager;
- Sale create/cancel: Owner/Manager;
- GST tax preview/config mutation: Owner/Manager;
- material-sale options/config mutation: Owner/Manager.

Web remediation:
- hide customer creation from read-only roles;
- customer payment/reversal actions align to Owner/Manager;
- sale creation/cancellation align to Owner/Manager;
- sale-detail payment action aligns to Owner/Manager;
- statement labels distinguish selected-period ledger values from authoritative current-account totals.

Commits:
- `8aa3986f`
- `b4125dc1`
- `6a8f4ecd`
- `5d5d03f0`
- `02af5331`

Supervisor/read-only users retain allowed read/document/share surfaces where backend permits them.

## Mobile review and fixes

REL02 found and fixed:
- customer mutation actions visible to read-only roles;
- customer financial mutation/reversal actions visible to read-only roles;
- sale creation visible to read-only roles;
- sale cancellation visible to read-only roles;
- direct Sale Type Chooser route could still attempt creation for read-only roles;
- Material Sale Settings route could expose mutation behavior to read-only roles;
- GST Settings contained fake fallback registration/profile data when the authoritative server setup was absent.

Commits:
- `62c35db9`
- `fcfc9172`
- `681a7370`
- `b68a6e34`
- `5c1e2b06`
- `e09da61b`
- `5016a43c`

Result:
- Owner/Manager mutation authority matches backend;
- read-only roles do not get fake/optimistic mutation UI;
- no fake GST fallback data is presented as real server configuration.

## Offline regression

Reviewed:
- Production offline create remains queued only for supported create flow;
- reversal/correction remain online-only;
- Mobile Plant context survives offline restart when a previously saved valid Plant exists;
- forced server reselection remains global and cannot be bypassed by navigation;
- offline state does not manufacture new Plant authorization.

Focused Mobile tests:
- forced Plant reselection;
- offline active-Plant preservation.

## Negative / security review

REL02 includes and/or inherits focused coverage for:
- tenant BOLA;
- Plant BOLA;
- zero-membership non-Owner;
- full-account customer financial scope;
- inactive/removed Plant access;
- session revocation;
- statement/invoice/receipt source authorization;
- stock/financial no-mutation on denied operations;
- Production reversal conflict;
- notification isolation;
- share audit privacy;
- idempotency/concurrency across stock/financial paths.

## Registered backend integration index

The integration index includes, among others:
- customer statement CS-R01/CS-R02;
- W-R01/W-R02 communication;
- REL01 financial Plant scope;
- REL02 customer financial scope;
- P2C-11;
- P2C-12;
- Production D00-D08;
- Sales/GST;
- Customer/Vendor financial;
- Cashier;
- Notifications;
- Auth/session/Plant safety.

## Final role-contract review

Reviewed current backend routes against Web/Mobile gates.

Customer:
- create/update/delete → Owner/Manager;
- Web/Mobile mutation UI → Owner/Manager.

Customer Payment:
- create/reverse → Owner/Manager;
- receipt/list reads → Owner/Manager/Supervisor;
- mutation UI → Owner/Manager.

Sales:
- create/cancel/tax-preview/GST settings/material-sale mutations → Owner/Manager;
- list/detail/export/GST setup reads → Owner/Manager/Supervisor;
- Web/Mobile mutation UI → Owner/Manager.

Result: **PASS**.

## Known release dependency

REL02 does not close REL01's separate populated-database migration execution requirement.

That is the only remaining prerequisite before REL03 can close.

## Result

**REL02 DONE.**

Combined Backend/Web/Mobile manual/static regression review: **PASS**.

No unresolved P0 code defect was found after the final REL02 remediation set above.
