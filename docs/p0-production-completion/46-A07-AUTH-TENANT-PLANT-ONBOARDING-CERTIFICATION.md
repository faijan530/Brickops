# A07 — Final Auth / Tenant / Plant / Existing-Onboarding Certification

Status: **DONE — manual/static certification with focused automated coverage already committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope

Final certification of the approved Auth/Tenant/Plant/Onboarding workstream:

- registration/login;
- own-session visibility and revocation;
- tenant business profile;
- tenant logo;
- plant metadata/default plant;
- staff/plant assignment;
- access removal and active-plant reselection;
- password recovery/reset and old-session revocation;
- existing onboarding status/resume;
- tenant/plant/RBAC isolation;
- Web/Mobile/offline behavior.

No new onboarding state machine was added. The existing `release/phase-2` onboarding authority remains canonical.

## Existing certified foundation

### A01 — Sessions
Already certified:
- own-session listing;
- revoke one;
- revoke others;
- current-session identity;
- logout uses authenticated session identity;
- BOLA protection;
- refresh/revoke race safety;
- inactive-user fresh-login rejection.

Backend evidence:
- `backend/tests/integration/auth-sessions.p2b05a.integration.test.ts`
- `39-A01-SESSION-CERTIFICATION.md`

### A02 — Tenant business profile
Already certified:
- owner-controlled profile mutation;
- same-tenant read;
- strict validation;
- timezone/locale;
- GSTIN uniqueness;
- no tenant-id spoofing;
- historical invoice snapshot immutability.

Evidence:
- `backend/tests/integration/tenant-profile.p2b05a.integration.test.ts`
- `40-A02-TENANT-PROFILE-CERTIFICATION.md`

### A03 — Tenant logo
Already certified:
- bounded PNG/JPEG validation;
- durable tenant-scoped storage;
- owner-only upload/delete;
- authenticated same-tenant read;
- missing-object graceful degradation;
- replacement cleanup;
- no storage-key leakage.

Evidence:
- `backend/tests/integration/tenant-logo.p2b05a.integration.test.ts`
- `41-A03-TENANT-LOGO-CERTIFICATION.md`

### A04 — Plant metadata/default
Already certified:
- latitude/longitude/timezone;
- deterministic first/default/fallback/reactivation behavior;
- owner-only set-default;
- exactly one active default under concurrency;
- inactive plant cannot be default;
- cross-tenant protection.

Evidence:
- `backend/tests/integration/plant-metadata-default.p2b05a.integration.test.ts`
- `42-A04-PLANT-METADATA-DEFAULT-CERTIFICATION.md`

### A05 — Active plant safety
Already certified:
- stale/inactive active plant fails closed;
- explicit reselection;
- owner all-plant semantics;
- non-owner zero-membership semantics;
- Mobile canonical session plant;
- offline queued-write protection.

Evidence:
- `backend/tests/integration/active-plant-safety.p2b05a.integration.test.ts`
- `45-A05-ACTIVE-PLANT-SAFETY-CERTIFICATION.md`

## Existing onboarding authority — certified, not rebuilt

Reviewed existing flow:
- registration returns onboarding state;
- first plant setup;
- default masters setup;
- persisted backend onboarding status;
- Web resume/routing;
- Mobile resume/routing;
- successful login after completion remains COMPLETED.

Focused existing evidence:
- `backend/tests/e2e/onboarding.flow.test.ts`
- `backend/tests/integration/onboarding.service.test.ts`

A06 remains **NOT_REQUIRED**.

## Password recovery / reset

Reviewed current production recovery flow and committed integration evidence.

Verified behavior represented in tests:
- enumeration-safe forgot-password response;
- serialized single open recovery flow;
- bounded/single-use temporary challenge;
- stale/superseded challenge rejection;
- password reset revokes all active sessions;
- old access token rejected;
- old refresh token rejected;
- old password rejected;
- new password accepted;
- completed recovery audited;
- expired recovery flow can be replaced safely.

Evidence:
- `backend/tests/integration/password-recovery.p2ae12.integration.test.ts`
- `backend/tests/integration/password-recovery-stale-flow.p2ae12.integration.test.ts`

## Staff / plant assignment

Reviewed:
- same-tenant active plant validation;
- active cashier protection before removing a plant assignment;
- responsible-person protection;
- last-owner protection;
- staff deactivation revokes sessions;
- cashier deactivation occurs atomically where required;
- role-based staff-management restriction.

Evidence:
- `backend/tests/integration/staff.integration.test.ts`

## A07 UI completion delivered

### Mobile Sessions & Devices

Delivered:
- typed A01 session API;
- list current/other sessions;
- current-device identification;
- revoke another session;
- revoke all other sessions;
- link from More → Account & Session.

Commits:
- `aee50556` — Mobile own-session API.
- `247dcac1` — Sessions screen.
- `0de899b1` — Sessions route.
- `87fdc96a` — More navigation.

### Web Sessions & Devices

Delivered:
- typed A01 session API;
- session list;
- current-session badge;
- revoke other device;
- revoke all other devices;
- Settings navigation;
- dashboard title metadata.

Commits:
- `fd0e31b7` — Web own-session API.
- `62b09f3e` — Web Sessions screen.
- `ed8dede6` — Settings navigation.
- `c5def116` — dashboard metadata.

### Mobile Business Profile

Delivered using the real A02/A03 APIs:
- business identity;
- legal name;
- GSTIN;
- contact details;
- address;
- state/district/PIN;
- timezone;
- server locale visibility;
- logo status;
- safe logo removal for Owner;
- read-only behavior for non-Owner if manually reached.

Commits:
- `e96952af` — Mobile Business Profile screen.
- `28eb65d1` — route.
- `29080eb5` — More navigation.

#### Mobile logo upload decision

The current Mobile package does not include a verified native image/document picker.

A07 deliberately did **not** add a new native dependency during production-readiness work solely to upload a logo.

Current production-safe policy:
- Web Business Profile supports upload/replace/remove.
- Mobile supports profile management, logo status, and remove through the real backend.
- Backend upload API remains available for a future verified native picker.

This avoids introducing native build risk into the P0 branch.

### Mobile plant metadata/default

Delivered in the existing Active Plant surface:
- Owner-only Manage Plant Details action;
- latitude;
- longitude;
- timezone;
- set-default;
- server-authoritative mutation;
- refreshed list after mutation.

Commits:
- `dc0c6b9c` — plant metadata/default modal.
- `0f7ca7d5` — expose controls.
- `0309268d` — close/refetch after default change.

### Web plant metadata/default

Delivered in existing Plant Control:
- Manage Details action;
- latitude;
- longitude;
- timezone;
- default-plant action;
- inactive plant cannot be selected as default in UI;
- existing API/service remains authoritative.

Commits:
- `b84c8fc9` — default-plant mutation hook.
- `887c88ce` — Plant Details dialog.
- `5b5ae742` — Plant Control wiring.
- `fe681f32` — refreshed default-state UX.

## Additional A07 defect fixed

### Owner Control active plant switch

Existing P2C-12 Mobile Owner Control still changed only AsyncStorage/Zustand.

That could disagree with the A05 canonical server session.

Fixed:
- `530cae9b` — Owner Control plant switching now calls the canonical server active-plant endpoint before local persistence.

## Web active-plant behavior

Reviewed existing Web behavior:
- active plant is stored in auth/session context;
- normal safe first/default selection may initialize a fresh session;
- forced reselection never silently initializes;
- 409 `ACTIVE_PLANT_RESELECTION_REQUIRED` redirects to explicit selection;
- inactive plants are excluded from switcher;
- server acceptance occurs before local context becomes authoritative.

No additional Web A05/A07 defect remained after the plant settings work above.

## Mobile active-plant/offline behavior

Reviewed:
- canonical session plant read during post-auth;
- explicit invalidation route;
- server-confirmed plant switch;
- current allowed plant IDs refreshed before background sync;
- queued item with inaccessible plant becomes `NEEDS_ATTENTION`;
- `PLANT_ACCESS_REVOKED`;
- mutation is not dispatched.

## Tenant / plant / RBAC isolation conclusion

The reviewed boundaries consistently derive:
- tenant from authenticated session;
- non-Owner plant access from active memberships;
- Owner all-plant authority explicitly;
- default plant changes Owner-only;
- tenant profile mutation Owner-only;
- logo mutation Owner-only;
- own-session operations user-scoped;
- cross-tenant guessed session/plant/profile targets rejected.

No duplicate client-side authorization model was introduced.

## Execution evidence

Per current BrickOps execution rules:
- no CI;
- no GitHub Actions/workflow changes;
- automated tests are committed/registered evidence but are not claimed as executed in this GitHub-only work session.

Manual/static review completed across:
- backend auth/session/onboarding/tenant/plant/staff/password-recovery paths;
- Web auth/onboarding/profile/plant/session surfaces;
- Mobile auth/onboarding/profile/plant/session/offline-sync surfaces.

Executable combined regression remains required in REL02 before final merge.

## Result

**A07 DONE at the approved manual/static P0 task level.**

The Auth/Tenant/Plant/Onboarding workstream is now closed for implementation.

Next active task:
**D00 — Machine & Shift Masters**.
