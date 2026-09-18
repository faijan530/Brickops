# INT-12 — Combined Consolidated Baseline Verification

Status: **DONE — manual/static baseline**  
Verification mode: manual source, schema, migration, authorization, Web/Mobile integration and focused-test review. No CI/GitHub workflow was used, and no local build/test command is claimed as executed in this task.

## Branch integrity

Compared:
- base: `release/phase-2`
- head: `integration/p0-production-ready`

Current GitHub compare:
- status: **ahead**
- integration ahead: **198 commits**
- integration behind: **0 commits**
- merge base: `fe468f426923d04e36dcaf486efc9f0fb286fdad`

The consolidated branch therefore contains the current release baseline and does not omit any release commit.

## Schema and migration review

### Migration order — PASS

Recent sequence is ordered and collision-free:

- `20260908152500_p2c12_multi_plant_responsibility`
- `20260909090000_p2a_e12_password_recovery`
- `20260909193000_p2a_e12_password_recovery_hardening`
- `20260915193000_p2a_e13_invoice_profile_identity`
- `20260918160000_p2a05_notifications`

### Notification migration — PASS for consolidation baseline

`20260918160000_p2a05_notifications` is additive:
- creates Notification;
- NotificationRecipient;
- NotificationPreference;
- NotificationDevice;
- indexes/FKs only;
- does not drop/rewrite existing Alert, financial, stock, billing or tenant data.

Current Prisma models match the migration shape for these four notification entities.

Durable outbox/delivery/provider retry remain intentionally incomplete and are owned by N04/N05; they are not hidden by INT-12.

## Backend route/module integration — PASS

Current `app.ts` registers:
- existing Alert routes;
- new Notification routes;
- unified Customer Statement routes;
- new Customer Communication routes;
- current Customer Payment/Invoice/Sales routes.

No duplicate route mount or historical route replacement was found.

Customer Payment receipt endpoints are additive:
- `GET /customer-payments/:paymentId/receipt`;
- `GET /customer-payments/:paymentId/receipt/pdf`.

Communication endpoints are additive/read-oriented:
- reminder preview;
- share-start audit.

No communication path writes sale/payment/stock/customer-ledger financial truth.

## Notification transaction isolation — PASS

Business notification hooks use a best-effort `safePublish` boundary:
- notification failures are caught/logged;
- successful financial/stock operations do not become API failures merely because notification publication/provider delivery fails;
- idempotent business transactions therefore are not encouraged into unsafe retries by notification failure.

This is critical consolidation safety.

## Web/Mobile communication parity — PASS for baseline

Verified structural integration for:
- Web invoice sharing;
- Web statement/reminder/receipt sharing;
- Mobile invoice sharing;
- Mobile statement sharing;
- Mobile reminder/receipt sharing;
- editable native-share messages;
- same authoritative server PDF endpoints.

Statement sharing reuses the unified server-generated statement PDF; it does not introduce a second document renderer.

Payment receipts use current payment truth and clearly label the account value as `Current outstanding`.

Native share does not claim delivered/read status.

## Customer document identity — PASS

Current Customer Statement PDF is tenant/plant owned:
- tenant business name;
- tenant GSTIN;
- deterministic single-plant address/mobile where available.

No BrickOps logo/tagline/watermark/platform fallback was found in the statement renderer.

A remaining Mobile invoice-share fallback title still used `BrickOps Invoice`; this was a consolidation defect and was fixed in:

- `3dd8954972f86f17be93f7b59739a28c88e11cb6`

The fallback is now simply `Invoice`.

## Tenant/plant authorization review

### Shared operational scope defect — FIXED

The consolidated helper previously gave Owner tenant-wide access only when the Owner had zero UserPlant memberships. Once an Owner had even one membership, the helper incorrectly narrowed the Owner to those memberships.

That contradicted P2C-12's explicit Owner all-plant model.

Fixed:
- `7c7f579a8dee4a8c23cfa52dd2496a6066ffa9c7` — Owner now remains `allPlants: true` regardless of membership rows; non-Owners remain active-membership scoped.
- `0858c8eb0cd9d84bb29969cbabe30a87531d2c24` — focused integration regression added: an Owner with membership only in Plant A can still request Plant B profitability.

### Existing source-module authorization gaps — MAPPED, not hidden

These predate consolidation and are explicitly owned by later P0 tasks:

1. Customer Statement currently authorizes by tenant + role and does not yet apply the shared operational plant-scope helper.
   - owner: **CS03 / A05**
2. InvoiceService still uses older membership semantics where zero membership rows can become effectively global and membership activity/plant status are not centralized through the shared helper.
   - owner: **A05 / CS03** and downstream W security certification
3. Tenant-wide/unallocated customer-payment records may have no deterministic plant attribution.
   - owner: central financial/plant-scope policy during A05/CS03; P2C-02 does not invent a second policy.

These gaps do not require reverting consolidation; they are already represented in the P0 completion program.

## P2C-12 responsibility regression — VERIFIED IN BASELINE

INT-10 correction remains present:
- any active same-tenant user may be assigned as responsible person by Owner;
- responsibility assignment remains Owner-only;
- UserPlant remains access authority;
- assignment creates/reactivates access;
- previous responsible access is not removed automatically.

Commits:
- `c7e35a96`
- `43fd163d`
- `b080262f`

## Focused test/source review

Registered focused coverage was inspected for:
- notification targeting/policy;
- customer communication validators/templates/receipt PDF;
- unified statement service/PDF/export;
- P2C-12 responsibility;
- P2C-12 profitability/plant scope;
- Web customer communication templates;
- Mobile notifications/customer communication.

No claim is made that these suites were executed during INT-12.

The manual/static program therefore records:
- test registration/intent: PASS;
- obvious source/JSX/route/schema consistency: PASS;
- actual command execution: **NOT RUN in INT-12**.

Full executable backend/Web/Mobile regression remains mandatory in final release certification (REL01/REL02) before the integration branch is merged to release/phase-2.

## Known document-rendering limitation — MAPPED

Invoice/Statement/Receipt PDFs still rely on existing handcrafted/basic PDF text/font infrastructure. Full Hindi/Marathi/Devanagari Unicode rendering is not certified by this baseline.

Owner:
- CS02 / CS07;
- final document/release certification.

## Consolidation defects found in INT-12

1. Mobile invoice fallback exposed platform branding.
   - fixed: `3dd89549`
2. Shared Owner plant scope became membership-limited when any membership existed.
   - fixed: `7c7f579a`
   - regression coverage: `0858c8eb`

No remaining **consolidation-specific** defect found threatens current release financial, stock, billing or tenant behavior.

## Result

**PASS — CONSOLIDATED BASELINE IS READY FOR INT-13 DECLARATION AT THE AGREED MANUAL/STATIC LEVEL.**

This does **not** mean the full P0 program or production release is certified. Stage B/C/D implementation and REL00–REL03 remain required.
