# Module 3 — Raw Material Inventory & Vendor Payables

## PRD + DLD 

---

# 1. Module Overview

## Module Name

Module 3 — Raw Material Inventory & Vendor Payables

---

# Objective

This module manages:

* raw material purchasing
* plant-wise inventory
* material stock movement
* vendor payable integration
* purchase payment handling
* inventory adjustments
* low stock monitoring

This module acts as the operational + financial bridge between:

* vendor accounts
* raw material inventory
* production operations

---

# 2. Core Design Principles

---

# 2.1 Inventory + Financial Integration

Material purchases must automatically affect:

```text id="qfwwf5"
Inventory
Vendor Ledger
Vendor Outstanding
Payment History
```

Inventory and vendor accounting should never remain disconnected.

---

# 2.2 Plant-Level Inventory

Inventory must always remain:

* plant-specific
* isolated
* independently trackable

---

# 2.3 Offline-First Operations

Purchase and inventory operations must work:

* in low internet
* in unstable internet
* fully offline environments

---

# 2.4 Immutable Inventory Ledger

Inventory movement history must remain:

* append-only
* auditable
* immutable

---

# 2.5 Fast Operational UX

Operators should:

* complete purchase entries quickly
* use cached dropdowns
* avoid repetitive typing
* use touch-friendly UI

---

# 2.6 Future Scalability

Architecture must support future:

* automatic recipe deduction
* warehouse transfers
* AI procurement forecasting
* purchase returns
* advanced costing

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Material Purchase Entry

## Objective

Record incoming raw material purchases.

---

# Supported Materials

Examples:

```text id="w4m3e6"
Cement
Fly Ash
Sand
Bheksi
```

---

# Purchase Entry Fields

| Field          | Required |
| -------------- | -------- |
| Plant          | Yes      |
| Vendor         | Yes      |
| Material       | Yes      |
| Quantity       | Yes      |
| Unit           | Yes      |
| Rate           | Yes      |
| Transport Cost | Optional |
| Invoice Number | Optional |
| Purchase Date  | Yes      |
| Notes          | Optional |

---

# Auto Calculations

System automatically calculates:

* material amount
* transport amount
* total payable amount

---

# Business Rules

| Rule              | Description |
| ----------------- | ----------- |
| Quantity required | Yes         |
| Vendor required   | Yes         |
| Material required | Yes         |
| Plant required    | Yes         |
| Negative stock    | Not allowed |

---

# FEATURE 2 — Integrated Payment Handling

## Objective

Allow payment settlement during purchase entry itself.

---

# Payment Status Types

| Status       |
| ------------ |
| Fully Paid   |
| Partial Paid |
| Due / Credit |

---

# Fully Paid Flow

User enters:

* paid amount
* payment method

System:

* marks purchase as paid
* updates vendor ledger
* outstanding becomes zero

---

# Partial Payment Flow

User enters:

* partial amount paid

System:

* creates payable balance
* updates outstanding automatically

---

# Due / Credit Flow

No payment made initially.

System:

* creates full vendor payable
* marks purchase as pending

---

# Supported Payment Methods

| Method        |
| ------------- |
| Cash          |
| UPI           |
| Bank Transfer |
| Cheque        |

---

# FEATURE 3 — Cashier / Accountant Tracking

## Objective

Track who handled purchase payment.

---

# Every Payment Must Store

| Field             |
| ----------------- |
| Paid By User      |
| Payment Timestamp |
| Payment Method    |
| Notes             |

---

# Example

```text id="9s9uv6"
Paid By:
Rohit Sharma (Cashier)

Method:
UPI

Amount:
₹10,000
```

---

# FEATURE 4 — Plant-Wise Material Inventory

## Objective

Track current inventory availability per plant.

---

# Features

### Current Stock Visibility

View:

* available stock
* low stock alerts
* stock movement history

---

# Example

| Material | Stock    |
| -------- | -------- |
| Cement   | 120 Bags |
| Fly Ash  | 15 Tons  |

---

# FEATURE 5 — Material Inventory Ledger

## Objective

Maintain complete inventory transaction history.

---

# Ledger Entry Types

| Type           | Description        |
| -------------- | ------------------ |
| PURCHASE_IN    | Material purchased |
| PRODUCTION_OUT | Material consumed  |
| ADJUSTMENT     | Manual correction  |
| DAMAGE         | Damaged material   |

---

# Functional Requirements

| Feature               | Supported |
| --------------------- | --------- |
| Immutable ledger      | Yes       |
| Chronological history | Yes       |
| Plant filtering       | Yes       |
| Material filtering    | Yes       |

---

# FEATURE 6 — Vendor Payable Integration

## Objective

Automatically integrate purchases with vendor accounting.

---

# Purchase Impact

When purchase is created:

```text id="wjlwmz"
Inventory Updated
      ↓
Vendor Ledger Updated
      ↓
Outstanding Updated
```

---

# Vendor Ledger Entry Types

| Type     | Meaning             |
| -------- | ------------------- |
| PURCHASE | Factory owes vendor |
| PAYMENT  | Factory paid vendor |

---

# FEATURE 7 — Material Adjustment Entry

## Objective

Allow authorized inventory corrections.

---

# Adjustment Reasons

```text id="e8j8p9"
Physical mismatch
Damage
Inventory correction
Wastage
```

---

# Business Rules

| Rule               | Description   |
| ------------------ | ------------- |
| Reason required    | Yes           |
| Audit log required | Yes           |
| Restricted access  | Manager/Owner |

---

# FEATURE 8 — Low Stock Alerts

## Objective

Warn users about low inventory levels.

---

# Alert Logic

```text id="t7yk6v"
Current Stock < Threshold
```

---

# FEATURE 9 — Offline Inventory Queue

## Objective

Support offline inventory and payment operations.

---

# Offline Supported Features

| Feature        | Offline |
| -------------- | ------- |
| Purchase entry | Yes     |
| Payment entry  | Yes     |
| Stock viewing  | Cached  |
| Vendor lookup  | Cached  |

---

# Sync Flow

```text id="r2a50r"
Offline Purchase
      ↓
Stored Locally
      ↓
Internet Available
      ↓
Auto Sync
      ↓
Server Update
```

---

# Duplicate Prevention

Use:

* local UUID
* idempotency keys

---

# 4. Non-Functional Requirements (NFR)

# 4.1 Performance

| Operation     | Target   |
| ------------- | -------- |
| Purchase save | < 1 sec  |
| Stock fetch   | < 200 ms |
| Vendor lookup | < 200 ms |

---

# 4.2 Offline Support

Supported offline:

* purchase entry
* payment entry
* cached stock viewing
* cached vendor lookup

---

# 4.3 Scalability

Architecture must support:

* thousands of inventory transactions
* multi-plant operations
* large ledger history

---

# 4.4 Reliability

Required:

* transaction-safe writes
* retry-safe sync
* duplicate prevention
* immutable ledgers

---

# 4.5 Security

Required:

* JWT authentication
* RBAC validation
* tenant isolation
* audit logs

---

# 4.6 Maintainability

Required:

* modular services
* reusable repositories
* centralized validation
* inventory engine separation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="k2mwjq"
backend/
└── src/
    ├── modules/
    │   ├── material-purchase/
    │   ├── material-stock/
    │   ├── material-ledger/
    │   ├── material-adjustment/
    │   ├── low-stock/
    │   └── inventory-sync/
```

---

# Example Module Structure

```text id="8qynlo"
material-purchase/
├── materialPurchase.controller.ts
├── materialPurchase.service.ts
├── materialPurchase.repository.ts
├── materialPurchase.routes.ts
├── materialPurchase.validator.ts
├── materialPurchase.types.ts
└── materialPurchase.mapper.ts
```

---

# 5.2 Database Design

# material_purchases

```text id="y2i3q5"
id
tenant_id
plant_id
vendor_id
material_id
quantity
unit_id
rate
transport_cost
total_amount
payment_status
paid_amount
due_amount
invoice_number
purchase_date
notes
created_by
created_at
updated_at
```

---

# material_stock

```text id="84t8x6"
id
tenant_id
plant_id
material_id
current_quantity
unit_id
low_stock_threshold
updated_at
```

---

# material_stock_ledger

```text id="es6r89"
id
tenant_id
plant_id
material_id
ledger_type
reference_type
reference_id
quantity
balance_after
notes
created_by
created_at
```

---

# material_adjustments

```text id="k9ls3n"
id
tenant_id
plant_id
material_id
adjustment_type
quantity
reason
notes
created_by
created_at
```

---

# 5.3 Purchase Transaction Flow

```text id="zq2xmm"
Purchase Entry
      ↓
DB Transaction Start
      ↓
Create Purchase Record
      ↓
Update Material Stock
      ↓
Create Stock Ledger
      ↓
Create Vendor Ledger
      ↓
Create Payment Entry (if paid)
      ↓
Update Vendor Outstanding
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# 5.4 API Design

# Purchase APIs

| Method | Endpoint                       |
| ------ | ------------------------------ |
| POST   | /api/v1/material-purchases     |
| GET    | /api/v1/material-purchases     |
| GET    | /api/v1/material-purchases/:id |

---

# Stock APIs

| Method | Endpoint                       |
| ------ | ------------------------------ |
| GET    | /api/v1/material-stock         |
| GET    | /api/v1/material-stock/summary |

---

# Ledger APIs

| Method | Endpoint                            |
| ------ | ----------------------------------- |
| GET    | /api/v1/material-ledger             |
| GET    | /api/v1/material-ledger/:materialId |

---

# Adjustment APIs

| Method | Endpoint                     |
| ------ | ---------------------------- |
| POST   | /api/v1/material-adjustments |

---

# Low Stock APIs

| Method | Endpoint                 |
| ------ | ------------------------ |
| GET    | /api/v1/low-stock-alerts |

---

# 5.5 Validation Rules

# Purchase Validation

| Field         | Rule     |
| ------------- | -------- |
| Plant         | Required |
| Vendor        | Required |
| Material      | Required |
| Quantity      | > 0      |
| Rate          | >= 0     |
| Purchase Date | Required |

---

# Payment Validation

| Field          | Rule             |
| -------------- | ---------------- |
| Paid Amount    | >= 0             |
| Payment Method | Required if paid |
| Payment Status | Required         |

---

# Adjustment Validation

| Field      | Rule               |
| ---------- | ------------------ |
| Quantity   | > 0                |
| Reason     | Required           |
| Permission | Manager/Owner only |

---

# 5.6 Repository Pattern

Architecture:

```text id="y3c82f"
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

# 5.7 Inventory Transaction Design

# Critical Rule

All stock operations must use DB transactions.

---

# Required Transaction Flows

| Flow                 | Transaction Required |
| -------------------- | -------------------- |
| Purchase entry       | Yes                  |
| Stock adjustment     | Yes                  |
| Production deduction | Yes                  |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="5d1oyy"
MATERIAL_PURCHASE_CREATED
MATERIAL_STOCK_UPDATED
MATERIAL_ADJUSTMENT_CREATED
LOW_STOCK_THRESHOLD_UPDATED
```

---

# 5.9 Frontend Folder Structure

```text id="v1pb6f"
frontend/
└── src/
    ├── modules/
    │   ├── material-purchase/
    │   ├── material-stock/
    │   ├── material-ledger/
    │   ├── material-adjustment/
    │   └── low-stock/
```

---

# Example Frontend Module

```text id="z7v6a4"
material-purchase/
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
* searchable dropdowns
* quick vendor selection
* quick payment selection
* touch-friendly inputs
* minimal typing

---

# Purchase Entry UX

```text id="r96epn"
Select Vendor
Select Material
Enter Quantity
Enter Rate

Payment Status:
( ) Paid
( ) Partial
( ) Due

If Partial:
Enter Paid Amount

Select Payment Method

[Save Purchase]
```

---

# Stock Dashboard UX

```text id="66vr6d"
Cement → 120 Bags
Fly Ash → 15 Tons

Low Stock Alerts:
- Cement below threshold
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* materials
* vendors
* stock
* recent purchases

---

# Offline Queue

Purchase/payment actions:

* stored locally
* retried automatically
* synced safely

---

# 5.12 State Management

| Type            | Tool            |
| --------------- | --------------- |
| Server state    | React Query     |
| Form state      | React Hook Form |
| Inventory cache | Zustand         |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC protection
* tenant-aware queries
* audit logging
* payment restrictions

---

# 5.14 Scalability Design

Architecture must support:

* large inventory history
* multi-plant scaling
* future warehouse support
* future AI procurement forecasting

---

# 6. Production-Ready Notes

# Backend Must Use

* Prisma DB transactions
* centralized error handling
* audit logging
* immutable ledger entries
* tenant-aware repositories
* indexed inventory queries
* idempotent APIs

---

# Frontend Must Use

* cached dropdowns
* optimistic updates
* loading skeletons
* offline queue strategy
* mobile-first Tailwind UI
* field-level validation

---

# 7. Future-Ready Extensions

Architecture must support future:

* purchase returns
* warehouse transfers
* AI procurement forecasting
* auto reorder alerts
* GST purchase accounting
* advanced costing engine

without major refactoring.

---

# 8. Module Completion Criteria

Module 3 is considered complete when:

* material purchase entry works
* full/partial/due payment handling works
* plant-wise inventory works
* material ledger works
* vendor payable integration works
* stock adjustments work
* low stock alerts work
* cashier tracking works
* offline queue works
* audit logging works
* frontend fully integrated
* transaction-safe inventory implemented
* tenant isolation verified
* APIs tested
* production-grade validation implemented
