# P2C-10 Customer Support & Assisted Service — Small-Task PRD + DLD

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Execution branch: `integration/p0-production-ready`
Hard gates for full module: P2A-05 notification delivery/realtime available; minimum P2C-07 help registry/knowledge lookup available.
Boundary: support/help/diagnostics; no silent impersonation or unrestricted tenant database access.

## SUP10-00 — Dependency / Trust-Boundary Gate
After prerequisites are DONE on the current integration branch, document customer/support/platform-admin roles, safe diagnostic sources, storage adapter and notification interface. Do not create another branch and do not write feature code.

## SUP10-01 — SupportRequest Domain
Models/status OPEN→IN_PROGRESS→WAITING_FOR_CUSTOMER/INTERNAL→RESOLVED→CLOSED (+ optional REOPENED), public reference, tenant/user/category/severity/summary/source/app metadata/timestamps. No hard delete; resolution note required; audit transitions.

## SUP10-02 — Support Message Conversation
Persistent SupportMessage CUSTOMER/AI/HUMAN_AGENT/SYSTEM, text/attachment/system-event types, append-oriented history, unread state where needed. Tenant user sees own tenant tickets; support actors only through platform trust boundary.

## SUP10-03 — Secure Attachments
SupportAttachment for JPEG/PNG/WebP/PDF and explicitly allowed formats; private storage key, size/MIME validation, randomized key, authorized signed access, retention/expiry, no executable archive, no local server path, strip EXIF where practical.

## SUP10-04 — Safe Diagnostic Context
Typed functions for authenticated support user/tenant metadata, subscription support state, onboarding, app/platform/version/locale/timezone/route, safe error/request IDs, offline sync status, feature availability/permission summary. Explicitly exclude customer/vendor ledgers, raw transactions, secrets and whole logs.

## SUP10-05 — Support AI Knowledge + Tool Boundary
Ground on P2C-07 curated help, stable error catalogue, release notes, known issues and safe diagnostics. Narrow tool allow-list only; tenant/user IDs derived from auth; model cannot override scope. Store responses/transcript, not hidden chain-of-thought. Low confidence/security/billing/data-corruption cases must escalate.

## SUP10-06 — Human Escalation
Create/append ticket from AI conversation with user-visible summary, safe context and attachments. Human agent join/leave, assignment and transcript continuity. Customer should not repeat issue. No silent tenant impersonation.

## SUP10-07 — Realtime/Notification Integration
Use P2A-05 for reply notifications and optional realtime transport; degrade to polling/refresh. Provider failure cannot lose support message. No duplicate notification spam.

## SUP10-08 — Callback Requests
SupportCallback with ASAP/SCHEDULED, securely stored phone, timezone, statuses REQUESTED/SCHEDULED/IN_PROGRESS/COMPLETED/MISSED/CANCELLED, assignment/outcome. No in-app VoIP and no false SLA promise.

## SUP10-09 — Assisted Access / Screen Sharing Consent
If first release includes screen share, use approved external/provider session; explicit customer consent; view-only by default; session start/end audit; never remote-control device silently. If infrastructure unavailable, this slice may be NOT_REQUIRED only if parent PRD/release decision explicitly permits deferral.

## SUP10-10 — Web + Mobile Support UX
Help → Ask AI → Chat with Support → Request Call path; ticket list/detail, messages, attachment, callback state, loading/empty/error/offline behavior. Support UI does not expose platform/internal security docs.

## SUP10-11 — Platform Support Console / Security / Retention
Search/filter/assign/severity/status, safe context view, no unrestricted SQL/data browser, privileged assisted access audited with reason/consent. Define retention for tickets/attachments/diagnostics and sanitize logs.

## SUP10-12 — Final Certification
E2E: user opens contextual help → AI guided response using safe context → escalation → ticket + transcript → human reply notification → attachment → callback → resolve. Negative: cross-tenant ticket/attachment, malicious file, model-provided tenant ID, secrets in logs, notification outage. Security/privacy/load/regression across auth/subscription/offline. remain on the integration branch for final combined certification.
