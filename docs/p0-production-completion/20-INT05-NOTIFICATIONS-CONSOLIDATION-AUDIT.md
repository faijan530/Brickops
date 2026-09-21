# INT-05 — Notifications Controlled Consolidation Audit

Status: **DONE**
Verification mode: manual BrickOps architecture + backend/Web/mobile review. No CI/GitHub workflow used.

## Source

Historical branch:
`feature/p2a-05-notifications-alerts@157efaf28e856c4cb797a70154b7e30b2a985c95`

The historical branch was 80 commits ahead / 205 behind `release/phase-2` and could not be safely merged.

PR #46 was opened only to expose the conflict set, then closed unmerged after controlled port completion.

## Ported

### Database
- Notification
- NotificationRecipient
- NotificationPreference
- NotificationDevice
- final Prisma relations
- migration re-sequenced to:
  `20260918160000_p2a05_notifications`

The old never-released Sep-1/Sep-2 feature migration IDs were removed because current Phase-2 already has later live migrations.

### Backend
- notification controller/routes/repository/service;
- policy/targeting/stream;
- Expo push adapter;
- business notification hooks;
- API registration;
- post-success hooks for:
  - customer payments;
  - vendor payments;
  - damage;
  - material adjustment;
  - labour payments;
  - GST sales;
  - legacy/material sales;
  - subscription risk;
  - cashier handover;
  - expenses;
  - material purchases;
  - production + production overrides;
  - staff access changes.

Hooks were manually integrated into current Phase-2 services without replacing newer plant-scope, responsibility, GST, inventory, financial or staff protections.

Idempotent create flows use `result.reused` guards where available. Notification dedupe keys provide an additional exactly-once materialization boundary.

### Web
- notification API client;
- notification bell;
- notification center;
- preferences;
- authenticated fetch-based SSE;
- current DashboardTopbar integration.

### Mobile
- notification screen;
- notification API;
- Expo push registration/listeners;
- push policy;
- notification route;
- PushNotificationsGate;
- logout device cleanup;
- More-screen Notification Center entry;
- Expo Notifications plugin/dependency;
- package lock merged into current dependency graph;
- mobile notification tests.

## Explicitly not ported

- old `docs/p0-production-completion/**` copies;
- generic AuditRepository → notification bridge;
- unrelated mobile app icon changes;
- old lint-warning changes;
- `legacy-peer-deps` npm setting;
- wholesale stale service files / formatting.

The generic audit bridge remains as an unused historical ported service file only. It is not registered because explicit business hooks already cover overlapping events and dual registration would create duplicate notifications.

## Manual consolidation findings for INT-06

INT-06 must harden these concrete issues before the consolidated baseline is accepted:

1. Plant targeting currently treats any active user with zero active memberships as global. Current BrickOps all-plant semantics must be Owner-specific; Manager/Accountant/Supervisor must not receive unrelated plant notifications.
2. Device registration can transfer a globally unique push token to another authenticated user via ON CONFLICT. Device ownership semantics must be made explicit/safe.
3. Mobile Notification Center should apply the same safe deep-link allow-list used by push taps.
4. Notification list pagination/query inputs need stable validation for NaN/invalid values.
5. Review preferences/critical-priority policy so mandatory critical in-app alerts cannot be silently disabled if parent PRD requires them.
6. Confirm direct Expo push remains an interim adapter only; durable outbox/delivery/retry remain N04/N05 work.
7. Confirm notification publishing is post-domain-commit and provider failure cannot alter business truth.
8. Confirm no explicit-hook + audit-bridge duplicate path exists.

## Result

**PASS for controlled consolidation.**

The historical source branch is now frozen. All remaining Notifications fixes/development occur only on:
`integration/p0-production-ready`.
