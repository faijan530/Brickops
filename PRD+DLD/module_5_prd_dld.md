
# Module 5 — Sales, Dispatch & Billing

## PRD + DLD 

---

# 1. Module Overview

## Module Name

Module 5 — Sales, Dispatch & Billing

---

# Objective

This module manages:

* customer sales
* order lifecycle
* dispatch workflow
* delivery operations
* invoice generation
* finished goods stock deduction
* sales visibility

This module acts as the operational bridge between:

```text id="1eqf72"
Finished Goods Inventory
        ↓
Sales Order
        ↓
Dispatch
        ↓
Delivery
        ↓
Invoice
        ↓
Customer Ledger
```

This module is tightly integrated with:

* Module 4 → Finished Goods Inventory
* Module 5A → Customer Financial Foundation

---

# 2. Core Design Principles

---

# 2.1 Inventory-Integrated Sales

Sales operations must automatically affect:

* finished goods stock
* sales ledger
* customer outstanding
* dispatch history

---

# 2.2 Customer Financial Integration

Sales must automatically integrate with:

* customer ledger
* outstanding balance
* payment history
* credit sales

---

# 2.3 Plant-Level Dispatch

Dispatch operations must remain:

* plant-specific
* traceable
* independently manageable

---

# 2.4 Offline-First Dispatch Operations

Sales and dispatch operations must work:

* without internet
* during field delivery
* during loading operations

---

# 2.5 Immutable Sales History

Sales history must remain:

* append-only
* auditable
* immutable

---

# 2.6 Fast Operational UX

Dispatch operators should:

* create sales quickly
* assign vehicles quickly
* avoid repetitive typing
* use touch-friendly workflows

---

# 2.7 Future Scalability

Architecture must support future:

* e-way bills
* GPS tracking
* WhatsApp invoice sharing
* transport billing
* route optimization

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Sales Entry

## Objective

Create customer sales orders.

---

# Sales Types

| Type             |
| ---------------- |
| Direct Sale      |
| Order-Based Sale |

---

# Sales Entry Fields

| Field         | Required |
| ------------- | -------- |
| Plant         | Yes      |
| Customer      | Yes      |
| Brick Size    | Yes      |
| Quantity      | Yes      |
| Rate          | Yes      |
| Sales Date    | Yes      |
| Delivery Date | Optional |
| Notes         | Optional |

---

# Payment Modes

Supports:

* fully paid
* partial paid
* due / credit sales

---

# Auto Calculations

System automatically calculates:

* item subtotal
* GST amount
* total invoice amount
* outstanding amount

---

# Business Rules

| Rule                      | Description |
| ------------------------- | ----------- |
| Customer required         | Yes         |
| Stock validation required | Yes         |
| Quantity > 0              | Required    |
| Negative stock            | Not allowed |

---

# FEATURE 2 — Sales Status Workflow

## Objective

Track complete sales lifecycle.

---

# Sales Statuses

| Status     |
| ---------- |
| Draft      |
| Confirmed  |
| Dispatched |
| Delivered  |
| Completed  |
| Cancelled  |

---

# Status Flow

```text id="tchm0h"
Draft
   ↓
Confirmed
   ↓
Dispatched
   ↓
Delivered
   ↓
Completed
```

---

# Business Rules

| Rule                       | Description |
| -------------------------- | ----------- |
| Dispatch before confirm    | Not allowed |
| Cancel after delivery      | Not allowed |
| Stock deduction on confirm | Yes         |

---

# FEATURE 3 — Finished Goods Stock Deduction

## Objective

Automatically deduct finished stock during sales.

---

# Inventory Impact

When sales are confirmed:

```text id="wsm04n"
Finished Goods Stock
        ↓
Quantity Deducted
        ↓
Inventory Ledger Created
```

---

# Business Rules

| Rule                       | Description |
| -------------------------- | ----------- |
| Negative stock             | Not allowed |
| Transaction-safe deduction | Required    |
| Plant inventory validation | Required    |

---

# FEATURE 4 — Customer Ledger Integration

## Objective

Automatically integrate sales with customer accounts.

---

# Sales Impact

When sales are created:

```text id="g4g7l5"
Sales Entry
      ↓
Customer Ledger Entry
      ↓
Outstanding Updated
```

---

# Ledger Entry Types

| Type    | Meaning               |
| ------- | --------------------- |
| SALE    | Customer owes factory |
| PAYMENT | Customer paid factory |

---

# FEATURE 5 — Dispatch Management

## Objective

Manage vehicle and delivery workflow.

---

# Dispatch Fields

| Field          | Required |
| -------------- | -------- |
| Vehicle Number | Yes      |
| Driver         | Yes      |
| Dispatch Date  | Yes      |
| Loading Notes  | Optional |

---

# Dispatch Statuses

| Status     |
| ---------- |
| Pending    |
| Loading    |
| In Transit |
| Delivered  |

---

# Features

### Vehicle Assignment

Assign:

* vehicle
* driver
* dispatch schedule

---

# FEATURE 6 — Delivery Confirmation

## Objective

Confirm successful delivery.

---

# Confirmation Methods

| Method           |
| ---------------- |
| OTP Verification |
| Photo Upload     |

---

# Delivery Fields

| Field          | Required |
| -------------- | -------- |
| Delivered By   | Yes      |
| Delivery Time  | Yes      |
| Delivery OTP   | Optional |
| Delivery Photo | Optional |

---

# FEATURE 7 — Billing & Invoice Generation

## Objective

Generate customer invoices.

---

# Invoice Types

| Type            |
| --------------- |
| GST Invoice     |
| Non-GST Invoice |

---

# Invoice Features

* invoice numbering
* GST calculation
* customer billing details
* downloadable PDF invoice

---

# Example Invoice Number

```text id="e2j19m"
INV-2026-0001
```

---

# FEATURE 8 — Sales Ledger

## Objective

Maintain immutable sales transaction history.

---

# Ledger Entry Types

| Type               | Description        |
| ------------------ | ------------------ |
| SALE_CREATED       | Sale created       |
| STOCK_DEDUCTED     | Stock reduced      |
| DISPATCH_CREATED   | Dispatch started   |
| DELIVERY_CONFIRMED | Delivery completed |
| INVOICE_GENERATED  | Invoice generated  |

---

# FEATURE 9 — Dispatch Dashboard

## Objective

Provide dispatch visibility.

---

# Dashboard Widgets

Display:

* pending dispatches
* today deliveries
* dispatch summary
* vehicle assignments

---

# FEATURE 10 — Offline Sales & Dispatch Queue

## Objective

Support offline dispatch operations.

---

# Offline Supported Operations

| Operation             | Offline |
| --------------------- | ------- |
| Sales entry           | Yes     |
| Dispatch creation     | Yes     |
| Delivery confirmation | Yes     |
| Invoice viewing       | Cached  |

---

# Sync Flow

```text id="3frfr7"
Offline Dispatch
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

| Operation          | Target  |
| ------------------ | ------- |
| Sales save         | < 1 sec |
| Dispatch creation  | < 1 sec |
| Invoice generation | < 2 sec |

---

# 4.2 Offline Support

Supported offline:

* sales entry
* dispatch creation
* delivery confirmation
* cached invoice viewing

---

# 4.3 Scalability

Architecture must support:

* multiple plants
* large sales history
* thousands of dispatches

---

# 4.4 Reliability

Required:

* transaction-safe writes
* retry-safe sync
* immutable ledgers
* duplicate prevention

---

# 4.5 Security

Required:

* JWT authentication
* RBAC validation
* tenant isolation
* audit logging

---

# 4.6 Maintainability

Required:

* modular services
* reusable repositories
* centralized validation
* dispatch engine separation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="9w7ev5"
backend/
└── src/
    ├── modules/
    │   ├── sales/
    │   ├── dispatch/
    │   ├── delivery/
    │   ├── invoice/
    │   ├── sales-ledger/
    │   └── sales-sync/
```

---

# Example Module Structure

```text id="8q6w1y"
sales/
├── sales.controller.ts
├── sales.service.ts
├── sales.repository.ts
├── sales.routes.ts
├── sales.validator.ts
├── sales.types.ts
└── sales.mapper.ts
```

---

# 5.2 Database Design

# sales

```text id="t7qghr"
id
tenant_id
plant_id
customer_id
sales_status
payment_status
invoice_number
sales_date
delivery_date
subtotal_amount
gst_amount
paid_amount
due_amount
total_amount
notes
created_by
created_at
updated_at
```

---

# sales_items

```text id="0gcn2z"
id
tenant_id
sale_id
brick_size_id
quantity
rate
amount
created_at
```

---

# dispatches

```text id="1c2y6r"
id
tenant_id
sale_id
vehicle_number
driver_id
dispatch_status
dispatch_date
loading_notes
created_by
created_at
```

---

# deliveries

```text id="xjyslm"
id
tenant_id
dispatch_id
delivery_otp
delivery_photo_url
delivered_by
delivered_at
created_at
```

---

# sales_ledger

```text id="1oy89t"
id
tenant_id
sale_id
ledger_type
reference_type
reference_id
notes
created_by
created_at
```

---

# 5.3 Sales Transaction Flow

```text id="0s5e6n"
Sales Entry
      ↓
DB Transaction Start
      ↓
Create Sale
      ↓
Validate Finished Stock
      ↓
Deduct Finished Stock
      ↓
Create Inventory Ledger
      ↓
Create Customer Ledger
      ↓
Update Customer Outstanding
      ↓
Generate Invoice
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# 5.4 API Design

# Sales APIs

| Method | Endpoint                 |
| ------ | ------------------------ |
| POST   | /api/v1/sales            |
| GET    | /api/v1/sales            |
| GET    | /api/v1/sales/:id        |
| PATCH  | /api/v1/sales/:id/status |

---

# Dispatch APIs

| Method | Endpoint                      |
| ------ | ----------------------------- |
| POST   | /api/v1/dispatches            |
| GET    | /api/v1/dispatches            |
| PATCH  | /api/v1/dispatches/:id/status |

---

# Delivery APIs

| Method | Endpoint           |
| ------ | ------------------ |
| POST   | /api/v1/deliveries |

---

# Invoice APIs

| Method | Endpoint                     |
| ------ | ---------------------------- |
| GET    | /api/v1/invoices/:saleId     |
| GET    | /api/v1/invoices/:saleId/pdf |

---

# 5.5 Validation Rules

# Sales Validation

| Field            | Rule     |
| ---------------- | -------- |
| Customer         | Required |
| Quantity         | > 0      |
| Stock validation | Required |
| Rate             | >= 0     |

---

# Dispatch Validation

| Field          | Rule     |
| -------------- | -------- |
| Vehicle Number | Required |
| Driver         | Required |

---

# Delivery Validation

| Field         | Rule     |
| ------------- | -------- |
| Delivered By  | Required |
| Delivery Time | Required |

---

# 5.6 Repository Pattern

Architecture:

```text id="tdhr87"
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

# 5.7 Transaction Design

# Critical Rule

All sales operations must use DB transactions.

---

# Required Transaction Flows

| Flow               | Transaction Required |
| ------------------ | -------------------- |
| Sales confirmation | Yes                  |
| Stock deduction    | Yes                  |
| Dispatch creation  | Yes                  |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="fjlwmz"
SALE_CREATED
SALE_CONFIRMED
STOCK_DEDUCTED
DISPATCH_CREATED
DELIVERY_CONFIRMED
INVOICE_GENERATED
```

---

# 5.9 Frontend Folder Structure

```text id="4w1mdm"
frontend/
└── src/
    ├── modules/
    │   ├── sales/
    │   ├── dispatch/
    │   ├── delivery/
    │   ├── invoice/
    │   ├── sales-ledger/
    │   └── dispatch-dashboard/
```

---

# Example Frontend Module

```text id="1y6m0w"
sales/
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
* quick dispatch workflow
* searchable dropdowns
* touch-friendly UI
* minimal typing

---

# Sales Entry UX

```text id="5q8w4x"
Select Customer
Select Brick Size
Enter Quantity
Enter Rate

Payment Mode:
( ) Paid
( ) Partial
( ) Due

[Create Sale]
```

---

# Dispatch UX

```text id="bjzlgw"
Assign Vehicle
Assign Driver
Select Dispatch Date

[Start Dispatch]
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* customers
* finished stock
* sales history
* dispatches

---

# Offline Queue

Sales operations:

* stored locally
* synced automatically
* retried safely

---

# 5.12 State Management

| Type         | Tool            |
| ------------ | --------------- |
| Server state | React Query     |
| Form state   | React Hook Form |
| Sales cache  | Zustand         |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC protection
* tenant-aware queries
* audit logging
* dispatch permission control

---

# 5.14 Scalability Design

Architecture must support:

* large sales history
* multi-plant dispatch
* future transport integrations
* future GPS systems

---

# 6. Production-Ready Notes

# Backend Must Use

* Prisma DB transactions
* centralized error handling
* immutable ledgers
* audit logging
* indexed sales queries
* tenant-aware repositories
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

* e-way bills
* WhatsApp invoice sharing
* GPS tracking
* route optimization
* transport billing
* advanced delivery workflow

without major refactoring.

---

# 8. Module Completion Criteria

Module 5 is considered complete when:

* sales entry works
* finished stock deduction works
* customer ledger integration works
* dispatch management works
* delivery confirmation works
* invoice generation works
* sales ledger works
* offline sales queue works
* audit logging works
* frontend fully integrated
* sales transactions are atomic
* tenant isolation verified
* APIs tested
* production-grade validation implemented
