# P2C-04 Acquisition Attribution, Campaign & Partner Codes — Small-Task PRD + DLD

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Execution branch: `integration/p0-production-ready`
Hard gates: P2C-03 referral/promo and P2C-05 activation merged. P2A-02/P2A-03 remain authorities.

## AC04-00 — Dependency & Branch Gate
Verify referral IDs/events and adoption activation contract are DONE on the current integration branch. Document public registration handoff. Do not create another branch and do not write feature code.

## AC04-01 — TenantAcquisition Schema
One original record per tenant: stable source enum, campaign/partner/referral/promotion links, bounded sanitized UTM/landing metadata, captured/registered/activated/first-paid timestamps. Commercial metadata only; never authorization/billing truth.

## AC04-02 — Website Capture
Carry UTM + validated codes through P2A-03 registration handoff. Browser values untrusted; sanitize lengths; server validates referral/partner/promo/campaign; analytics failure cannot block registration; retry creates one record.

## AC04-03 — Campaign Management
Simple AcquisitionCampaign model/API/admin UX with code/name/channel/date/status/promotion link/notes. No ad-platform dependency or fabricated spend/ROI.

## AC04-04 — Growth Partner Attribution
Simple GrowthPartner identity/code/status/type, no partner login. Deterministic precedence when referral + partner both supplied; never expose tenant data to partner.

## AC04-05 — Activation/Paid Projection
Consume P2C-05 activation and verified P2A-02 first paid event; never accept browser activated/paid claims; retries update once. Preserve original source across later visits.

## AC04-06 — Partner Reward Status (Optional Commercial Slice)
If partner commissions are currently required, implement minimal PartnerConversionReward PENDING/APPROVED/PAID/CANCELLED with privileged reason/audit; no wallet/payout gateway. Otherwise mark NOT_REQUIRED with evidence.

## AC04-07 — Platform Admin Reporting
Group registrations/trials/activation/paid by source/campaign/partner/referral/date. Database-side aggregates, no tenant operational data. Privileged correction endpoint requires audit reason/version-safe update.

## AC04-08 — Certification
UTM sanitation, invalid code cannot grant benefit, original attribution immutable, retry idempotency, correction race, analytics outage doesn't break registration. E2E campaign/partner link → register → activate → pay → report. remain on the integration branch for final combined certification.
