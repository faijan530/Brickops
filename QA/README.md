# BrickOps QA — P2A-E13

This folder is the local QA contract for **P2A-E13 — Professional Invoice, Billing Profile & Document UX**.

Authoritative requirement:
- Confluence: `P2A-E13 — Professional Invoice, Billing Profile & Document UX — PRD + DLD`
- Feature branch: `feature/p2a-e13-professional-invoice-billing-documents`
- Base branch: `release/phase-2`

## Files

- `P2A-E13-LOCAL-QA-PLAYBOOK.md` — exact local setup, build, automated test, manual QA, positive/negative/security/regression scenarios, defect-fix and retest workflow.
- `P2A-E13-INDEPENDENT-REVIEW-FINDINGS.md` — backend, web/UIUX and mobile findings discovered during the post-implementation review, fixes made, and mandatory final retest gates.
- `P2A-E13-PRINT-DOWNLOAD-PARITY-CHECKLIST.md` — mandatory regression checklist for the historical BrickOps-branding/plain-receipt mismatch between Print, Download PDF and mobile share/download.
- `P2A-E13-QA-REPORT-TEMPLATE.md` — evidence-oriented report template to complete before merge consideration.

## Non-negotiable QA rules

1. **Never test against production data or a production database.** Use a disposable/local QA database.
2. **Do not change `.github/workflows` or add CI work for this feature.** Verification is local.
3. Confluence P2A-E13 is the source of truth. P2A-E11 remains authoritative for GST calculation/tax snapshot rules.
4. Do not mark the feature PASS because one invoice looks correct. Execute the complete playbook.
5. A failure must be reproduced, root-caused, fixed minimally, retested at the failing level, then the relevant broader regression suite must be rerun.
6. Never change historical financial values merely to make a test pass.
7. Never weaken tenant/plant authorization or validation to make QA green.
8. Record commands actually executed and their real results. Do not claim tests passed if they were skipped or not run.
9. Validate both **new invoices** and **legacy invoices**.
10. Tenant logo is optional in P2A-E13. Absence of a logo must produce a clean text business header, not an empty/broken placeholder.
11. Complete the independent-review retest gates, especially snapshot immutability, cancelled/void rendering, document-type parity, state/GST consistency and failed-profile-load protection.
12. Complete the Print/Download parity checklist. Any customer-facing `BrickOps` seller fallback, `SALES RECEIPT` fallback, or Print/PDF seller mismatch is a release blocker.

Start with `P2A-E13-LOCAL-QA-PLAYBOOK.md`, then use `P2A-E13-INDEPENDENT-REVIEW-FINDINGS.md` and `P2A-E13-PRINT-DOWNLOAD-PARITY-CHECKLIST.md` as the final focused regression gates.
