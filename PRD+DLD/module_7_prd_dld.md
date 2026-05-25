# Module 7 — Expense Management

## PRD + DLD 

---

# 1. Module Overview

## Module Name

Module 7 — Expense Management

---

# Objective

This module manages:

* operational expense tracking
* plant-wise expense management
* expense categorization
* labour expenses
* maintenance expenses
* transport expenses
* expense reporting

This module acts as the financial operations layer for:

* factory operational costing
* daily cash flow visibility
* expense analytics
* profitability tracking

---

# 2. Core Design Principles

---

# 2.1 Plant-Level Expense Isolation

Expenses must remain:

* plant-specific
* independently traceable
* tenant-isolated

---

# 2.2 Financial Traceability

Every expense must remain:

* auditable
* immutable
* chronologically traceable

---

# 2.3 Offline-First Expense Operations

Expense entries must work:

* without internet
* during field operations
* during plant activities

---

# 2.4 Fast Operational UX

Operators should:

* quickly enter expenses
* use predefined categories
* minimize typing
* use touch-friendly flows

---

# 2.5 Expense Categorization

All expenses must belong to categories for:

* reporting
* analytics
* operational visibility

---

# 2.6 Future Scalability

Architecture must support future:

* expense approval workflow
* recurring expenses
* attachment uploads
* GST expense accounting
* AI cost analytics

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Expense Entry

## Objective

Record operational business expenses.

---

# Expense Entry Fields

| Field            | Required |
| ---------------- | -------- |
| Plant            | Yes      |
| Expense Category | Yes      |
| Amount           | Yes      |
| Expense Date     | Yes      |
| Payment Method   | Optional |
| Notes            | Optional |

---

# Supported Expense Categories

Examples:

```text id="3n4z7r"
Diesel
Labour
Maintenance
Transport
Electricity
Miscellaneous
```

---

# Business Rules

| Rule                   | Description |
| ---------------------- | ----------- |
| Amount > 0             | Required    |
| Category required      | Yes         |
| Plant required         | Yes         |
| Future date restricted | Yes         |

---

# FEATURE 2 — Expense Categorization

## Objective

Organize expenses into meaningful categories.

---

# Features

### Category-Wise Tracking

Track:

* category totals
* category history
* monthly category breakdown

---

# Example

| Category    | Amount  |
| ----------- | ------- |
| Diesel      | ₹20,000 |
| Labour      | ₹55,000 |
| Maintenance | ₹12,000 |

---

# FEATURE 3 — Payment Method Tracking

## Objective

Track how expenses were paid.

---

# Supported Payment Methods

| Method        |
| ------------- |
| Cash          |
| UPI           |
| Bank Transfer |
| Cheque        |

---

# Expense Payment Fields

| Field             |
| ----------------- |
| Paid By User      |
| Payment Method    |
| Payment Timestamp |
| Notes             |

---

# FEATURE 4 — Expense Ledger

## Objective

Maintain immutable expense transaction history.

---

# Ledger Entry Types

| Type              | Description       |
| ----------------- | ----------------- |
| EXPENSE_CREATED   | Expense recorded  |
| EXPENSE_UPDATED   | Expense modified  |
| EXPENSE_CANCELLED | Expense cancelled |

---

# Functional Requirements

| Feature               | Supported |
| --------------------- | --------- |
| Immutable ledger      | Yes       |
| Chronological history | Yes       |
| Plant filtering       | Yes       |
| Category filtering    | Yes       |

---

# FEATURE 5 — Plant-Wise Expense Tracking

## Objective

Track operational expenses per plant.

---

# Features

Display:

* plant-wise expense totals
* category-wise plant expense
* monthly plant expense trends

---

# Example

| Plant   | Monthly Expense |
| ------- | --------------- |
| Plant A | ₹1,20,000       |
| Plant B | ₹85,000         |

---

# FEATURE 6 — Expense Dashboard

## Objective

Provide operational expense visibility.

---

# Dashboard Widgets

Display:

* today expense
* monthly expense
* category-wise expense
* top expense category
* plant-wise expense

---

# FEATURE 7 — Expense Reports

## Objective

Generate operational expense reports.

---

# Report Types

| Report                       |
| ---------------------------- |
| Daily Expense Report         |
| Monthly Expense Report       |
| Plant-Wise Expense Report    |
| Category-Wise Expense Report |

---

# Export Support

| Format         |
| -------------- |
| PDF            |
| Printable View |

---

# FEATURE 8 — Offline Expense Queue

## Objective

Support offline expense operations.

---

# Offline Supported Operations

| Operation         | Offline |
| ----------------- | ------- |
| Expense entry     | Yes     |
| Expense viewing   | Cached  |
| Dashboard viewing | Cached  |

---

# Sync Flow

```text id="t2h97k"
Offline Expense Entry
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

| Operation           | Target  |
| ------------------- | ------- |
| Expense save        | < 1 sec |
| Expense report load | < 2 sec |
| Dashboard load      | < 2 sec |

---

# 4.2 Offline Support

Supported offline:

* expense entry
* cached expense reports
* cached dashboard

---

# 4.3 Scalability

Architecture must support:

* multiple plants
* large expense history
* thousands of expense entries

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
* financial engine separation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="8c4t5k"
backend/
└── src/
    ├── modules/
    │   ├── expense/
    │   ├── expense-ledger/
    │   ├── expense-category/
    │   ├── expense-report/
    │   ├── expense-dashboard/
    │   └── expense-sync/
```

---

# Example Module Structure

```text id="u9k2jp"
expense/
├── expense.controller.ts
├── expense.service.ts
├── expense.repository.ts
├── expense.routes.ts
├── expense.validator.ts
├── expense.types.ts
└── expense.mapper.ts
```

---

# 5.2 Database Design

# expenses

```text id="aq9yq4"
id
tenant_id
plant_id
expense_category_id
amount
payment_method
expense_date
paid_by_user_id
notes
created_by
created_at
updated_at
```

---

# expense_categories

```text id="t0a7gm"
id
tenant_id
name
is_default
created_at
updated_at
```

---

# expense_ledger

```text id="0o0jkl"
id
tenant_id
expense_id
ledger_type
reference_type
reference_id
notes
created_by
created_at
```

---

# 5.3 Expense Transaction Flow

```text id="6oz4m4"
Expense Entry
      ↓
DB Transaction Start
      ↓
Create Expense Record
      ↓
Create Expense Ledger
      ↓
Update Expense Dashboard Cache
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# 5.4 API Design

# Expense APIs

| Method | Endpoint             |
| ------ | -------------------- |
| POST   | /api/v1/expenses     |
| GET    | /api/v1/expenses     |
| GET    | /api/v1/expenses/:id |
| PATCH  | /api/v1/expenses/:id |

---

# Expense Category APIs

| Method | Endpoint                   |
| ------ | -------------------------- |
| POST   | /api/v1/expense-categories |
| GET    | /api/v1/expense-categories |

---

# Expense Report APIs

| Method | Endpoint                           |
| ------ | ---------------------------------- |
| GET    | /api/v1/expense-reports/daily      |
| GET    | /api/v1/expense-reports/monthly    |
| GET    | /api/v1/expense-reports/plant-wise |

---

# Dashboard APIs

| Method | Endpoint                  |
| ------ | ------------------------- |
| GET    | /api/v1/expense-dashboard |

---

# 5.5 Validation Rules

# Expense Validation

| Field        | Rule     |
| ------------ | -------- |
| Plant        | Required |
| Category     | Required |
| Amount       | > 0      |
| Expense Date | Required |

---

# Category Validation

| Field              | Rule        |
| ------------------ | ----------- |
| Category Name      | Required    |
| Duplicate Category | Not allowed |

---

# 5.6 Repository Pattern

Architecture:

```text id="kxzh4f"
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

All expense operations must use DB transactions.

---

# Required Transaction Flows

| Flow                 | Transaction Required |
| -------------------- | -------------------- |
| Expense creation     | Yes                  |
| Expense update       | Yes                  |
| Expense cancellation | Yes                  |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="lkhjj7"
EXPENSE_CREATED
EXPENSE_UPDATED
EXPENSE_CANCELLED
EXPENSE_CATEGORY_CREATED
```

---

# 5.9 Frontend Folder Structure

```text id="k1u4kg"
frontend/
└── src/
    ├── modules/
    │   ├── expense/
    │   ├── expense-category/
    │   ├── expense-report/
    │   ├── expense-dashboard/
    │   └── expense-ledger/
```

---

# Example Frontend Module

```text id="ax7m7h"
expense/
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
* minimal typing
* quick category selection
* touch-friendly UI
* fast expense entry

---

# Expense Entry UX

```text id="fqq7mp"
Select Plant
Select Expense Category
Enter Amount
Select Payment Method
Add Notes

[Save Expense]
```

---

# Expense Dashboard UX

```text id="llc1nc"
Today's Expense → ₹12,500

Top Category:
Diesel → ₹5,000

Plant A Expense:
₹8,000
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* expense categories
* recent expenses
* dashboard summary

---

# Offline Queue

Expense operations:

* stored locally
* synced automatically
* retried safely

---

# 5.12 State Management

| Type          | Tool            |
| ------------- | --------------- |
| Server state  | React Query     |
| Form state    | React Hook Form |
| Expense cache | Zustand         |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC protection
* tenant-aware queries
* audit logging
* expense permission checks

---

# 5.14 Scalability Design

Architecture must support:

* large expense history
* multi-plant expense tracking
* future accounting integrations
* future approval workflow

---

# 6. Production-Ready Notes

# Backend Must Use

* Prisma DB transactions
* centralized error handling
* immutable ledger entries
* audit logging
* indexed expense queries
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

* recurring expenses
* expense approval workflow
* attachment uploads
* GST expense accounting
* AI expense analytics
* profitability analysis

without major refactoring.

---

# 8. Module Completion Criteria

Module 7 is considered complete when:

* expense entry works
* category management works
* expense ledger works
* plant-wise expense tracking works
* expense dashboard works
* expense reports work
* offline expense queue works
* audit logging works
* frontend fully integrated
* expense transactions are atomic
* tenant isolation verified
* APIs tested
* production-grade validation implemented
