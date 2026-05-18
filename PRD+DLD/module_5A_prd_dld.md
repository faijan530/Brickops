# BrickOps

# Module 5A — Customer Management & Customer Financial Foundation

## PRD + DLD 

---

# 1. Module Overview

## Module Name

Module 5A — Customer Management & Customer Financial Foundation

---

# Objective

This module manages:

* customer profiles
* customer financial accounts
* customer ledger
* customer outstanding balances
* payment history
* settlement tracking
* customer credit sales

This module acts as the financial foundation for:

* sales
* dispatch
* billing
* payment recovery
* customer account management

---

# 2. Core Design Principles

---

# 2.1 Customer-Centric Financial Architecture

All future:

* sales
* payments
* settlements
* adjustments

must connect to a unified customer account system.

---

# 2.2 Tenant Isolation

Customer data must remain:

* tenant-specific
* isolated
* secure

Example:

```text id="f6k4dj"
Tenant A Customers ≠ Tenant B Customers
```

---

# 2.3 Immutable Financial Ledger

Customer financial history must remain:

* append-only
* auditable
* immutable

No silent financial edits allowed.

---

# 2.4 Credit Sale Support

The architecture must fully support:

```text id="e0t7me"
UDHARI / CREDIT SALES
```

which is extremely common in brick factories.

---

# 2.5 Offline-First Customer Operations

Customer operations must work:

* without internet
* during field delivery
* during payment collection

---

# 2.6 Fast Operational UX

Operators should:

* quickly search customers
* instantly view outstanding
* easily record payments
* access ledger history fast

---

# 2.7 Future Scalability

Architecture must support future:

* credit limit blocking
* WhatsApp reminders
* overdue alerts
* AI payment prediction
* transport analytics

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Customer Profile Management

## Objective

Manage customer master records.

---

# Customer Fields

| Field           | Required |
| --------------- | -------- |
| Customer Name   | Yes      |
| Mobile Number   | Optional |
| GSTIN           | Optional |
| Address         | Optional |
| State           | Optional |
| District        | Optional |
| Delivery Notes  | Optional |
| Transport Notes | Optional |
| Credit Limit    | Optional |
| Notes           | Optional |

---

# Functional Requirements

| Feature          | Supported |
| ---------------- | --------- |
| Create customer  | Yes       |
| Update customer  | Yes       |
| Disable customer | Yes       |
| Search customer  | Yes       |
| Soft delete      | Yes       |

---

# Business Rules

| Rule                 | Description                    |
| -------------------- | ------------------------------ |
| Customer name unique | Per tenant                     |
| Mobile unique        | Optional but unique if present |
| GSTIN unique         | Optional but unique if present |
| Soft delete only     | Yes                            |

---

# FEATURE 2 — Customer Financial Account

## Objective

Maintain customer financial summary.

---

# Customer Account Summary Fields

| Field               |
| ------------------- |
| Total Sales         |
| Total Received      |
| Current Outstanding |
| Last Payment Date   |
| Last Sale Date      |

---

# Example

| Sales     | Received  | Outstanding |
| --------- | --------- | ----------- |
| ₹8,50,000 | ₹6,40,000 | ₹2,10,000   |

---

# FEATURE 3 — Customer Ledger Management

## Objective

Maintain complete customer transaction history.

---

# Ledger Entry Types

| Type       | Meaning               |
| ---------- | --------------------- |
| SALE       | Customer owes factory |
| PAYMENT    | Customer paid factory |
| ADJUSTMENT | Manual correction     |

---

# Example Ledger

| Date  | Type    | Debit   | Credit  |
| ----- | ------- | ------- | ------- |
| 1 May | Sale    | ₹21,000 | 0       |
| 5 May | Payment | 0       | ₹10,000 |

---

# Functional Requirements

| Feature               | Supported |
| --------------------- | --------- |
| Immutable ledger      | Yes       |
| Chronological history | Yes       |
| Running balance       | Yes       |
| Customer filtering    | Yes       |

---

# FEATURE 4 — Customer Payment Entry

## Objective

Allow customer payment settlement.

---

# Payment Fields

| Field          | Required |
| -------------- | -------- |
| Customer       | Yes      |
| Amount         | Yes      |
| Payment Method | Yes      |
| Payment Date   | Yes      |
| Notes          | Optional |

---

# Supported Payment Methods

| Method        |
| ------------- |
| Cash          |
| UPI           |
| Bank Transfer |
| Cheque        |

---

# Cashier Tracking

Every payment must track:

| Field            |
| ---------------- |
| Received By User |
| Timestamp        |
| Payment Method   |
| Notes            |

---

# FEATURE 5 — Customer Outstanding Tracking

## Objective

Track pending customer balances.

---

# Features

### Outstanding Dashboard

Display:

* total outstanding
* overdue customers
* latest payments

---

# Outstanding Logic

```text id="4gjw1n"
Outstanding =
Total Sales - Total Received
```

---

# FEATURE 6 — Credit Sale Support

## Objective

Support partial and due payments during sales.

---

# Supported Modes

| Mode         |
| ------------ |
| Fully Paid   |
| Partial Paid |
| Due / Credit |

---

# Example

```text id="s0tfm3"
Total Sale = ₹50,000

Paid = ₹20,000

Pending = ₹30,000
```

---

# FEATURE 7 — Customer Search & Quick Lookup

## Objective

Allow fast customer selection during sales.

---

# Features

* searchable dropdown
* recent customers
* cached customer lookup
* quick outstanding visibility

---

# FEATURE 8 — Customer Statement Generation

## Objective

Generate customer ledger statements.

---

# Statement Includes

* sales history
* payment history
* outstanding summary
* running balance

---

# Export Support

| Format         |
| -------------- |
| PDF            |
| Printable View |

---

# FEATURE 9 — Offline Customer Sync Engine

## Objective

Support offline customer operations.

---

# Offline Supported Features

| Feature            | Offline |
| ------------------ | ------- |
| Customer lookup    | Yes     |
| Customer selection | Yes     |
| Payment queue      | Yes     |
| Ledger viewing     | Cached  |

---

# Cached Customer Data

```text id="w9k6mz"
Customer profile
Outstanding balance
Recent transactions
```

---

# 4. Non-Functional Requirements (NFR)

# 4.1 Performance

| Operation       | Target   |
| --------------- | -------- |
| Customer search | < 200 ms |
| Ledger load     | < 1 sec  |
| Payment save    | < 1 sec  |

---

# 4.2 Offline Support

Supported offline:

* customer lookup
* payment entry
* cached ledger viewing

---

# 4.3 Scalability

Architecture must support:

* thousands of customers
* large ledger history
* multi-plant operations

---

# 4.4 Reliability

Required:

* transaction-safe payments
* retry-safe sync
* immutable ledgers
* idempotent APIs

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

```text id="u2e5py"
backend/
└── src/
    ├── modules/
    │   ├── customer/
    │   ├── customer-ledger/
    │   ├── customer-payment/
    │   ├── customer-summary/
    │   └── customer-sync/
```

---

# Example Module Structure

```text id="3xq4g2"
customer/
├── customer.controller.ts
├── customer.service.ts
├── customer.repository.ts
├── customer.routes.ts
├── customer.validator.ts
├── customer.types.ts
└── customer.mapper.ts
```

---

# 5.2 Database Design

# customers

```text id="blw9w4"
id
tenant_id
name
mobile
gstin
address
state
district
delivery_notes
transport_notes
credit_limit
notes
is_active
created_at
updated_at
```

---

# customer_ledger

```text id="jv55e4"
id
tenant_id
customer_id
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

# customer_payments

```text id="m5mqlx"
id
tenant_id
customer_id
payment_method
amount
received_by_user_id
payment_date
notes
created_at
```

---

# customer_account_summary

```text id="g79y2m"
id
tenant_id
customer_id
total_sales
total_received
current_outstanding
last_payment_date
last_sale_date
updated_at
```

---

# 5.3 Customer Financial Transaction Flow

# Payment Flow

```text id="e3z8xv"
Customer Payment Entry
      ↓
DB Transaction Start
      ↓
Create Payment Record
      ↓
Create Customer Ledger Entry
      ↓
Update Customer Summary
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# Sales Integration Flow

```text id="p2l3st"
Sales Entry
      ↓
Create Customer Ledger Entry
      ↓
Update Outstanding
```

---

# 5.4 API Design

# Customer APIs

| Method | Endpoint              |
| ------ | --------------------- |
| POST   | /api/v1/customers     |
| GET    | /api/v1/customers     |
| GET    | /api/v1/customers/:id |
| PATCH  | /api/v1/customers/:id |

---

# Customer Ledger APIs

| Method | Endpoint                            |
| ------ | ----------------------------------- |
| GET    | /api/v1/customer-ledger/:customerId |

---

# Customer Payment APIs

| Method | Endpoint                  |
| ------ | ------------------------- |
| POST   | /api/v1/customer-payments |
| GET    | /api/v1/customer-payments |

---

# Customer Summary APIs

| Method | Endpoint                             |
| ------ | ------------------------------------ |
| GET    | /api/v1/customer-summary/:customerId |
| GET    | /api/v1/customer-summary             |

---

# Statement APIs

| Method | Endpoint                                    |
| ------ | ------------------------------------------- |
| GET    | /api/v1/customer-statements/:customerId     |
| GET    | /api/v1/customer-statements/:customerId/pdf |

---

# 5.5 Validation Rules

# Customer Validation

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
| Customer       | Required |
| Payment Method | Required |

---

# 5.6 Repository Pattern

Architecture:

```text id="8mv5hz"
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

| Flow               | Transaction Required |
| ------------------ | -------------------- |
| Customer payment   | Yes                  |
| Ledger update      | Yes                  |
| Outstanding update | Yes                  |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="0kw7bh"
CUSTOMER_CREATED
CUSTOMER_UPDATED
CUSTOMER_PAYMENT_CREATED
CUSTOMER_LEDGER_UPDATED
CUSTOMER_DISABLED
```

---

# 5.9 Frontend Folder Structure

```text id="6nzzr6"
frontend/
└── src/
    ├── modules/
    │   ├── customer/
    │   ├── customer-ledger/
    │   ├── customer-payment/
    │   └── customer-summary/
```

---

# Example Frontend Module

```text id="ymrx2r"
customer/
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
* quick customer lookup
* searchable dropdowns
* quick outstanding visibility
* touch-friendly UI
* minimal typing

---

# Customer Details Screen

```text id="vbjlwm"
Rahul Traders

Total Sales: ₹8,50,000
Received: ₹6,40,000
Outstanding: ₹2,10,000

Transaction History:
- Sales
- Payments
- Pending Dues
```

---

# Payment Entry UX

```text id="4slw7y"
Select Customer
Enter Amount
Select Payment Method
Add Notes

[Save Payment]
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* customer profiles
* outstanding balances
* recent payments

---

# Offline Queue

Customer payment actions:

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

| Type           | Tool            |
| -------------- | --------------- |
| Server state   | React Query     |
| Form state     | React Hook Form |
| Customer cache | Zustand         |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC protection
* tenant-aware queries
* audit logging
* payment permission checks

---

# 5.14 Scalability Design

Architecture must support:

* large ledger history
* thousands of customers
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

* overdue reminders
* WhatsApp payment reminders
* customer ranking
* credit blocking
* AI payment prediction
* customer profitability analysis

without major refactoring.

---

# 8. Module Completion Criteria

Module 5A is considered complete when:

* customer profile management works
* customer ledger works
* customer payments work
* outstanding tracking works
* credit sales support works
* cashier tracking works
* statement generation works
* offline customer sync works
* audit logging works
* frontend fully integrated
* immutable financial history implemented
* tenant isolation verified
* APIs tested
* production-grade validation implemented
