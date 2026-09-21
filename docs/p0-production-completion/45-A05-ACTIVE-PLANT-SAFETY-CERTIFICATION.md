# A05 — Active Plant Safety Certification

Status: **DONE — manual/static certification with focused tests committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Goal

Ensure a stale session or Mobile/Web client cannot continue operating on a plant after plant access is removed or the plant becomes inactive.

## Implementation reviewed

Existing A05 implementation already present before this certification included:

- canonical `Session.activePlantId`;
- `plantReselectionRequired`;
- request-time reconciliation in JWT middleware;
- selectable-plant validation through shared operational plant scope;
- Owner explicit all-plant semantics;
- non-Owner active-membership-only semantics;
- plant inactivation invalidating affected sessions;
- Web explicit plant reselection route and UI;
- Mobile refresh clearing invalid active-plant state;
- offline outbox plant binding and pre-dispatch allowed-plant check.

## Concrete defects found and fixed

### 1. Mobile plant selection was local-only

Problem:
`PlantContextScreen` updated AsyncStorage/Zustand without updating the canonical server session.

Fix:
- `07ee5a42` — Mobile selection now calls `PUT /auth/session/active-plant` first and persists locally only after server acceptance.

### 2. Canonical session plant could not be read by clients

Problem:
`SessionService.getActivePlantContext()` already existed but no GET route exposed it.

Fix:
- `e452512b` — controller exposes canonical current-session plant context.
- `74513900` — adds authenticated `GET /api/v1/auth/session/active-plant`.

### 3. Mobile bootstrap could silently replace invalidated plant context

Problem:
Mobile post-auth logic could derive a local plant without first checking whether the server explicitly required reselection.

Fix:
- `faaa9830` — Mobile auth API reads canonical session plant context.
- `776dad14` — post-auth uses canonical session plant and routes invalidated sessions to explicit plant selection.
- `2fce0d4c` — Plant Context screen no longer silently chooses the first plant during invalidation; successful forced reselection returns to the app.

### 4. Explicit-reselection policy needed a focused regression guard

Fix:
- `ef2b44e9` — central pure Mobile reselection policy helper.
- `1d94d79a` — post-auth uses the shared helper.
- `21e3e265` — focused Mobile policy tests.

## Backend security behavior verified

### Membership/access removed while session is active

`jwtAuthMiddleware` calls `sessionService.reconcileActivePlant()` on every authenticated request.

If the session plant is no longer selectable:
- `activePlantId` is cleared;
- `plantReselectionRequired=true`;
- normal protected requests fail with `409 ACTIVE_PLANT_RESELECTION_REQUIRED`;
- the reselection endpoint remains reachable.

Staff role/plant/status changes use the stricter existing behavior of revoking active sessions entirely.

### Plant inactivated while session is active

`PlantRepository.updatePlant()` calls `requirePlantReselectionForSessions()` transactionally when a plant becomes INACTIVE.

Affected active sessions are changed to:
- `activePlantId=null`;
- `plantReselectionRequired=true`.

Historical plant data remains preserved.

### Non-Owner with zero memberships

`resolveOperationalPlantScope()` returns:
- `allPlants=false`;
- only active UserPlant memberships.

Zero memberships therefore means zero selectable operational plants, not tenant-wide access.

### Owner semantics

Owner remains explicitly `allPlants=true`, independent of UserPlant rows, while the selected plant itself must still be active and belong to the authenticated tenant.

## Web verification

Reviewed current Web behavior:

- canonical server active-plant state stored in auth store;
- stale/inactive plant context is removed;
- `/dashboard/select-plant` provides explicit active-plant selection;
- only active plants are selectable;
- server acceptance occurs before local session context is updated;
- no silent reassignment during invalidation.

No additional Web code change was required in this certification slice.

## Mobile verification

Current Mobile behavior after fixes:

1. Post-auth reads server canonical plant context.
2. If `plantReselectionRequired=true`, local preference is cleared.
3. User is routed to `/plant-context`.
4. No first-plant silent fallback is shown for invalidated context.
5. User tap calls server `PUT /auth/session/active-plant`.
6. Local preference/state is updated only after server acceptance.
7. Forced reselection returns to the main app.

Fresh login with no invalidation may still choose the saved/first currently allowed plant and persists that choice to the canonical server session. That is distinct from access invalidation.

## Offline/stale Mobile safety

Reviewed:
- `mobile/src/core/sync/server-access.ts`
- `mobile/src/core/sync/engine.ts`
- `mobile/src/core/sync/operation-registry.ts`

Before queued writes are dispatched:
- Mobile refreshes current allowed plant IDs from the server;
- an outbox row whose immutable `plantId` is no longer allowed is marked `NEEDS_ATTENTION`;
- error code is `PLANT_ACCESS_REVOKED`;
- the queued mutation is not sent;
- immutable queued plant identity is independently validated;
- revoked/invalid auth is classified as AUTH_REQUIRED.

Therefore an offline transaction may exist locally using last-verified state, but it cannot be silently written to a now-inaccessible plant once synchronization reconnects.

## Focused tests added

Backend:
- `backend/tests/integration/active-plant-safety.p2b05a.integration.test.ts`
- registered in integration test index.

Coverage:
- membership removed mid-session;
- stale session fails closed;
- canonical session plant cleared;
- explicit reselection to remaining plant;
- non-Owner zero-membership denial;
- Owner all-plant semantics;
- plant inactivation invalidation;
- reselection after inactivation.

Mobile:
- `mobile/tests/auth-access.test.ts`
- explicit invalidation/reselection policy cases.

Existing offline sync tests also cover:
- immutable queued plant binding;
- auth/conflict retry classification.

## Execution evidence

Per the current BrickOps instruction:
- no CI;
- no GitHub workflow;
- no claim that the committed automated test suites were executed in this GitHub-only work session.

Manual/static architecture + backend + Web + Mobile + offline-flow review: **PASS**.

Executable combined verification remains mandatory in REL02 before merge to `release/phase-2`.

## Result

**A05 DONE at the agreed manual/static P0 task level.**

No stale active-plant authorization gap remains in the reviewed request/session/reselection path.

Next task: **A07 — Final Auth/Tenant/Plant/existing-Onboarding certification**.
