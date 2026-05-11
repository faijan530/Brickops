# Module 2A — Vendor Management & Vendor Financial Foundation

## PRD + DLD

---

# 1. Module Overview

## Module Name

Module 2A — Vendor Management & Vendor Financial Foundation

---

# Objective

This module manages:

* vendor profiles
* supplier information
* vendor financial accounts
* vendor ledger history
* payable tracking
* payment settlement tracking

This module acts as the financial foundation for:

* raw material purchases
* vendor payable management
* purchase accounting
* future accounting integrations

---

# 2. Core Design Principles

---

# 2.1 Vendor-Centric Architecture

Vendor financial history must remain centralized.

All future:

* purchases
* payments
* adjustments
* settlements

must connect to a unified vendor account system.

---

# 2.2 Tenant Isolation

Vendor data must remain fully tenant-isolated.

Example:

```text id="yzvkz6"
Tenant A Vendors ≠ Tenant B Vendors
```

---

# 2.3 Immutable Financial Ledger

Vendor financial history must remain:

* append-only
* auditable
* immutable

No silent financial edits allowed.

---

# 2.4 Offline-First Vendor Access

Vendor data must:

* cache locally
* support offline lookup
* support quick selection during purchases

---

# 2.5 Production-Grade Financial Design

Architecture must support:

* partial payments
* full settlement
* pending balances
* future purchase returns
* future GST purchase accounting

without redesign.

---

# 2.6 Fast Operational UX

Users should:

* quickly search vendors
* instantly view balances
* easily settle payments
* access ledger history fast

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Vendor Profile Management

## Objective

Manage supplier/vendor master records.

---

# Create Vendor

## Fields

| Field         | Required |
| ------------- | -------- |
| Vendor Name   | Yes      |
| Mobile Number | Optional |
| GSTIN         | Optional |
| Address       | Optional |
| State         | Optional |
| District      | Optional |
| Notes         | Optional |

---

# Functional Requirements

| Feature        | Supported |
| -------------- | --------- |
| Create vendor  | Yes       |
| Update vendor  | Yes       |
| Disable vendor | Yes       |
| Search vendor  | Yes       |
| Soft delete    | Yes       |

---

# Business Rules

| Rule               | Description                    |
| ------------------ | ------------------------------ |
| Vendor name unique | Per tenant                     |
| Mobile unique      | Optional but unique if present |
| GSTIN unique       | Optional but unique if present |
| Soft delete only   | Yes                            |

---

# FEATURE 2 — Vendor Financial Account

## Objective

Maintain financial account summary per vendor.

---

# Vendor Account Summary Fields

| Field               |
| ------------------- |
| Total Purchase      |
| Total Paid          |
| Current Outstanding |
| Last Payment Date   |
| Last Purchase Date  |

---

# Example

| Purchase  | Paid      | Outstanding |
| --------- | --------- | ----------- |
| ₹5,20,000 | ₹4,10,000 | ₹1,10,000   |

---

# FEATURE 3 — Vendor Ledger Management

## Objective

Maintain complete vendor financial transaction history.

---

# Ledger Entry Types

| Type       | Meaning                   |
| ---------- | ------------------------- |
| PURCHASE   | Factory owes vendor       |
| PAYMENT    | Factory paid vendor       |
| ADJUSTMENT | Manual balance correction |

---

# Example Ledger

| Date  | Type     | Debit   | Credit  |
| ----- | -------- | ------- | ------- |
| 1 May | Purchase | ₹21,000 | 0       |
| 3 May | Payment  | 0       | ₹10,000 |

---

# Functional Requirements

| Feature               | Supported |
| --------------------- | --------- |
| Ledger history        | Yes       |
| Chronological entries | Yes       |
| Immutable ledger      | Yes       |
| Running balance       | Yes       |

---

# FEATURE 4 — Vendor Payment Entry

## Objective

Allow vendor payment settlement.

---

# Payment Fields

| Field          | Required |
| -------------- | -------- |
| Vendor         | Yes      |
| Amount         | Yes      |
| Payment Method | Yes      |
| Payment Date   | Yes      |
| Notes          | Optional |

---

# Payment Methods

| Method        |
| ------------- |
| Cash          |
| UPI           |
| Bank Transfer |
| Cheque        |

---

# Cashier / Accountant Tracking

Every payment must track:

| Field          |
| -------------- |
| Paid By User   |
| Timestamp      |
| Payment Method |
| Notes          |

---

# FEATURE 5 — Vendor Outstanding Tracking

## Objective

Track pending vendor balances.

---

# Features

### Outstanding Dashboard

Display:

* total outstanding
* overdue vendors
* latest payments

---

# Vendor Outstanding Logic

```text id="d6f3ca"
Outstanding =
Total Purchase - Total Paid
```

---

# FEATURE 6 — Vendor Search & Quick Lookup

## Objective

Allow fast vendor selection during purchases.

---

# Features

* searchable vendor dropdown
* recent vendor suggestions
* cached vendor list
* quick balance visibility

---

# FEATURE 7 — Offline Vendor Sync Engine

## Objective

Support vendor operations in unstable internet environments.

---

# Offline Supported Features

| Feature          | Offline |
| ---------------- | ------- |
| Vendor lookup    | Yes     |
| Vendor selection | Yes     |
| Payment queue    | Yes     |
| Ledger viewing   | Cached  |

---

# Cached Vendor Data

```text id="nm97yu"
Vendor profile
Outstanding balance
Recent transactions
```

---

# 4. Non-Functional Requirements (NFR)

# 4.1 Performance

| Operation           | Target   |
| ------------------- | -------- |
| Vendor search       | < 200 ms |
| Vendor summary load | < 500 ms |
| Payment save        | < 1 sec  |

---

# 4.2 Offline Support

Supported offline:

* vendor lookup
* cached ledger viewing
* queued payment entry

---

# 4.3 Scalability

Architecture must support:

* thousands of vendors
* large ledger history
* multi-plant operations

---

# 4.4 Reliability

Required:

* transaction-safe payments
* retry-safe sync
* idempotent APIs
* immutable ledgers

---

# 4.5 Security

Required:

* JWT authentication
* tenant isolation
* RBAC validation
* audit logging

---

# 4.6 Maintainability

Required:

* modular services
* reusable repositories
* centralized validation
* financial engine separation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="1z8mdr"
backend/
└── src/
    ├── modules/
    │   ├── vendor/
    │   ├── vendor-ledger/
    │   ├── vendor-payment/
    │   ├── vendor-summary/
    │   └── vendor-sync/
```

---

# Example Module Structure

```text id="nb0e86"
vendor/
├── vendor.controller.ts
├── vendor.service.ts
├── vendor.repository.ts
├── vendor.routes.ts
├── vendor.validator.ts
├── vendor.types.ts
└── vendor.mapper.ts
```

---

# 5.2 Database Design

# vendors

```text id="lga9x7"
id
tenant_id
name
mobile
gstin
address
state
district
notes
is_active
created_at
updated_at
```

---

# vendor_ledger

```text id="j0wl2q"
id
tenant_id
vendor_id
reference_type
reference_id
entry_type
debit
credit
balance_after
notes
created_at
```

---

# vendor_payments

```text id="1qy4h2"
id
tenant_id
vendor_id
payment_method
amount
paid_by_user_id
payment_date
notes
created_at
```

---

# vendor_account_summary

```text id="qhsl1g"
id
tenant_id
vendor_id
total_purchase
total_paid
current_outstanding
last_payment_date
last_purchase_date
updated_at
```

---

# 5.3 Vendor Financial Transaction Flow

# Payment Flow

```text id="mvx5bk"
Vendor Payment Entry
      ↓
DB Transaction Start
      ↓
Create Payment Record
      ↓
Create Vendor Ledger Entry
      ↓
Update Vendor Summary
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# Purchase Integration Flow

```text id="02mjf8"
Material Purchase
      ↓
Create Vendor Ledger Entry
      ↓
Update Vendor Outstanding
```

---

# 5.4 API Design

# Vendor APIs

| Method | Endpoint            |
| ------ | ------------------- |
| POST   | /api/v1/vendors     |
| GET    | /api/v1/vendors     |
| GET    | /api/v1/vendors/:id |
| PATCH  | /api/v1/vendors/:id |

---

# Vendor Ledger APIs

| Method | Endpoint                        |
| ------ | ------------------------------- |
| GET    | /api/v1/vendor-ledger/:vendorId |

---

# Vendor Payment APIs

| Method | Endpoint                |
| ------ | ----------------------- |
| POST   | /api/v1/vendor-payments |
| GET    | /api/v1/vendor-payments |

---

# Vendor Summary APIs

| Method | Endpoint                         |
| ------ | -------------------------------- |
| GET    | /api/v1/vendor-summary/:vendorId |
| GET    | /api/v1/vendor-summary           |

---

# 5.5 Validation Rules

# Vendor Validation

| Field  | Rule                   |
| ------ | ---------------------- |
| Name   | Required               |
| Mobile | Optional, valid format |
| GSTIN  | Optional, valid GSTIN  |

---

# Payment Validation

| Field          | Rule     |
| -------------- | -------- |
| Amount         | > 0      |
| Vendor         | Required |
| Payment Method | Required |

---

# 5.6 Repository Pattern

Architecture:

```text id="g8jyzm"
Controller
   ↓
Service
   ↓
Repository
   ↓
Prisma
   ↓
PostgreSQL
```

---

# 5.7 Financial Integrity Rules

# Critical Rule

All financial operations must use DB transactions.

---

# Required Transaction Flows

| Flow                   | Transaction Required |
| ---------------------- | -------------------- |
| Vendor payment         | Yes                  |
| Vendor adjustment      | Yes                  |
| Purchase ledger update | Yes                  |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="fd8klt"
VENDOR_CREATED
VENDOR_UPDATED
VENDOR_PAYMENT_CREATED
VENDOR_LEDGER_UPDATED
VENDOR_DISABLED
```

---

# 5.9 Frontend Folder Structure

```text id="tbx6q4"
frontend/
└── src/
    ├── modules/
    │   ├── vendor/
    │   ├── vendor-ledger/
    │   ├── vendor-payment/
    │   └── vendor-summary/
```

---

# Example Frontend Module

```text id="u4llxr"
vendor/
├── components/
├── services/
├── schemas/
├── hooks/
├── store/
└── types/
```

---

# 5.10 Frontend UX Design

# Design Principles

* mobile-first
* fast vendor lookup
* searchable dropdowns
* quick outstanding visibility
* touch-friendly UI
* minimal typing

---

# Vendor Details Screen

```text id="0g2gg8"
Washim Traders

Total Purchase: ₹5,20,000
Total Paid: ₹4,10,000
Outstanding: ₹1,10,000

Transaction History:
- Purchases
- Payments
- Pending Dues
```

---

# Payment Entry UX

```text id="y9z09k"
Select Vendor
Enter Amount
Select Payment Method
Add Notes

[Save Payment]
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* vendor profiles
* outstanding balances
* recent payments

---

# Offline Queue

Vendor payment actions:

* stored locally
* retried automatically
* synced safely

---

# Duplicate Prevention

Use:

* local UUID
* idempotency keys

---

# 5.12 State Management

| Type         | Tool            |
| ------------ | --------------- |
| Server state | React Query     |
| Form state   | React Hook Form |
| Vendor cache | Zustand         |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC protection
* tenant-aware queries
* audit logs
* payment permission checks

---

# 5.14 Scalability Design

Architecture must support:

* large ledger history
* thousands of vendors
* future accounting integration
* multi-plant scaling

---

# 6. Production-Ready Notes

# Backend Must Use

* Prisma DB transactions
* centralized error handling
* immutable ledger entries
* audit logging
* indexed ledger queries
* tenant-aware repositories
* idempotent APIs

---

# Frontend Must Use

* cached dropdowns
* loading skeletons
* optimistic updates
* offline queue strategy
* mobile-first Tailwind UI
* field-level validation

---

# 7. Future-Ready Extensions

Architecture must support future:

* GST purchase accounting
* purchase returns
* vendor reminders
* accounting integrations
* AI vendor analytics
* vendor credit scoring
* auto settlement recommendations

without major refactoring.

---

# 8. Module Completion Criteria

Module 2A is considered complete when:

* vendor profile management works
* vendor ledger works
* vendor payments work
* outstanding balance tracking works
* cashier/accountant tracking works
* offline vendor cache works
* audit logging works
* frontend fully integrated
* immutable financial history implemented
* tenant isolation verified
* APIs tested
* production-grade validation implemented
