# A01 — Own Session Visibility & Revocation Certification

Status: **DONE — source/security/concurrency review PASS under the active P0 execution-mode override**

Branch: `integration/p0-production-ready`

Base check at completion:
- `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`
- integration branch: **379 commits ahead / 0 behind** before this evidence commit.

No GitHub Actions/CI was created or used. Runtime commands are not claimed as executed.

## Requirement coverage

### Required endpoints — PRESENT

- `GET /api/v1/auth/sessions`
- `POST /api/v1/auth/sessions/:id/revoke`
- `POST /api/v1/auth/sessions/revoke-others`

Authority:
- `backend/src/modules/auth/routes/auth.routes.ts`
- `backend/src/modules/auth/controller/auth.controller.ts`
- `backend/src/modules/auth/service/session.service.ts`

All three endpoints require `jwtAuthMiddleware`.

## Safe session metadata

`SessionService.listOwn()` returns:
- session id;
- status;
- current-session marker;
- reduced device summary;
- active plant summary when present;
- created/updated/expires/revoked timestamps.

It does **not** return:
- refresh token IDs;
- raw refresh tokens;
- raw access tokens;
- raw IP addresses.

The list query is scoped by both:
- authenticated `tenantId`;
- authenticated `userId`.

## Ownership / BOLA safety

`revokeOwn()` first resolves the target session using:
- session id;
- authenticated tenant id;
- authenticated user id.

A guessed session belonging to another tenant/user therefore returns `AUTH_SESSION_NOT_FOUND`.

Revocation update repeats the same ownership predicates and only changes ACTIVE rows.

Repeated revoke is idempotent:
- first call marks ACTIVE → REVOKED;
- subsequent calls return success with `alreadyInactive: true`;
- no duplicate state mutation is required.

## Logout ownership safety

The legacy baseline issue was a body-supplied session id being passed to repository revocation.

Current controller behavior is corrected:
- `AuthController.logout()` ignores any body session id;
- it uses `req.auth.sessionId`, `req.auth.tenantId` and `req.auth.userId`;
- repository revocation is additionally ownership scoped.

Focused integration coverage now locks this behavior:
- a caller supplying another tenant/user's guessed session id in the logout body only revokes the authenticated caller's own current session;
- the foreign target session remains active.

## Revoke-others safety

`revokeOthers()` updates only:
- authenticated tenant;
- authenticated user;
- ACTIVE sessions;
- excluding the authenticated current session id.

It records the revoked count in an audit event when a mutation occurred.

## Revoked refresh-token behavior

`AuthRepository.findActiveSessionByRefreshTokenId()` requires:
- ACTIVE session;
- unexpired session;
- ACTIVE/non-deleted tenant;
- ACTIVE/non-deleted user.

`AuthService.refresh()` additionally verifies:
- session user matches refresh token subject;
- session id matches refresh token session id.

Therefore a revoked session cannot refresh.

Focused integration coverage asserts a revoked session's refresh token receives `AUTH_REFRESH_INVALID`.

## Refresh-vs-revoke race

A refresh can observe the session immediately before a concurrent revoke and may finish token signing before the revoke transaction completes.

Security remains fail-closed because every authenticated request passes `jwtAuthMiddleware`, which rechecks the DB session and requires it to remain ACTIVE.

Focused coverage allows the refresh race itself to finish with either 200 or 401, then proves:
- after revoke completes, any access token returned by the racing refresh is rejected by an authenticated session endpoint.

This prevents a concurrently revoked session from retaining usable authenticated access.

## Staff deactivation / access-change revocation

The shared boundary:
- `revokeAllActiveUserSessions()`

is reused inside:
- staff role changes;
- plant-assignment changes;
- staff status changes including deactivation.

The revocation executes in the same staff-update DB transaction.

Authority:
- `backend/src/modules/staff/repository/staff.repository.ts`
- `backend/src/modules/auth/service/session.service.ts`

## Password reset compatibility

Password recovery continues to use the same shared revoke-all boundary in the reset transaction.

Authority:
- `backend/src/modules/auth/service/password-recovery.service.ts`

Existing password-recovery behavior is preserved:
- completed reset revokes existing ACTIVE sessions;
- old tokens become unusable;
- no duplicate session-revocation implementation was introduced.

## Concrete defect found and fixed during A01

### Inactive user could create a fresh session from login

Before A01 final verification:
- `AuthRepository.findUserByEmailOrMobile()` excluded soft-deleted users but did not exclude `status = INACTIVE`;
- `AuthService.login()` verified password and tenant state, but did not reject an inactive user before creating a session/token.

This meant a deactivated user could receive fresh credentials, although later authenticated requests would fail in JWT middleware.

That is still an invalid session-creation behavior and violated A01's deactivated-user acceptance requirement.

Fix:
- `AuthService.login()` now rejects non-ACTIVE users before password/session creation using generic `AUTH_INVALID`.

Commit:
- `db152976` — `fix(auth): block inactive users before session creation`

Focused coverage verifies:
- inactive login returns 401 / `AUTH_INVALID`;
- no new Session row is created.

## Focused A01 integration coverage

File:
- `backend/tests/integration/auth-sessions.p2b05a.integration.test.ts`

Coverage includes:
- own session listing;
- current-session marker;
- safe metadata/no raw IP;
- cross-tenant BOLA on revoke;
- revoke other-own session;
- repeated revoke idempotency;
- revoked refresh failure;
- revoke-others preserving current session;
- refresh-vs-revoke race fail-closed behavior;
- ownership-safe logout;
- inactive user cannot create a new session.

Commits:
- `84a161e1` — `test(auth): cover A01 session ownership and revocation`
- `a2a4731f` — `test(auth): lock logout session ownership`

## A01 UI scope

No new Web/Mobile session-management UI was added in A01.

Per the A01 DLD, API/security completion is authoritative here; cross-platform account/security UI completion remains explicitly owned by **A07**, where existing account/settings surfaces will be reconciled against all A01–A06 contracts.

## Manual certification result

Checked:
- route authentication;
- tenant/user/session ownership;
- idempotent revocation;
- refresh invalidation;
- current-session exclusion for revoke-others;
- shared staff deactivation/access-change revocation;
- password-reset compatibility;
- inactive-user login prevention;
- race fail-closed semantics;
- focused integration coverage source.

Concrete unresolved A01 P0 defect: **NONE after `db152976`.**

Runtime suite execution: **NOT CLAIMED** under the current manual-review execution mode.

Therefore:
- A01 → **DONE**;
- A02 is the next active tracker task.
