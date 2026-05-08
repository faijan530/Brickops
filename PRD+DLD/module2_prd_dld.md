# Module 2 — Master Data Management

## PRD + DLD (Production-Grade)

---

# 1. Module Overview

## Module Name

Module 2 — Master Data Management

---

# Objective

This module manages all reusable business master data required across the BrickOps™ platform.

It acts as the configuration foundation for:

* production
* inventory
* sales
* billing
* dispatch
* reporting

All downstream operational modules depend on this module.

---

# 2. Core Design Principles

---

# 2.1 Tenant-Isolated Masters

Every tenant maintains completely isolated master data.

Example:

```text id="8b5b4j"
Tenant A → Own Brick Sizes
Tenant B → Own Brick Sizes
```

No cross-tenant sharing.

---

# 2.2 Plant-Aware Architecture

Some masters are:

* tenant-wide
* plant-specific

Architecture must support both.

---

# 2.3 Offline-First Master Access

Master data must:

* cache locally
* load instantly
* work offline

because production and sales workflows depend heavily on fast master lookup.

---

# 2.4 Fast Operational UX

Factory users should:

* select from dropdowns
* avoid typing repeatedly
* use pre-configured defaults

---

# 2.5 Future Extensibility

Architecture must support future additions like:

* pricing formulas
* SKU systems
* dynamic tax rules
* AI recommendations
* recipe engines

without major redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Brick Size Management

## Objective

Manage brick size configurations used in:

* production
* inventory
* sales
* billing

---

# MVP Default Brick Sizes

During onboarding:

```text id="j6h3rr"
9 Inch Brick
8 Inch Brick
```

must automatically be created.

---

# Features

### Create Brick Size

Fields:

* Name
* Size Label
* Description (optional)

---

# Examples

| Name         | Size   |
| ------------ | ------ |
| 9 Inch Brick | 9 Inch |
| 8 Inch Brick | 8 Inch |
| Paver Block  | Paver  |

---

# Functional Requirements

| Feature             | Supported |
| ------------------- | --------- |
| Create brick size   | Yes       |
| Update brick size   | Yes       |
| Disable brick size  | Yes       |
| Default brick sizes | Yes       |
| Tenant isolation    | Yes       |

---

# Business Rules

| Rule                | Description                  |
| ------------------- | ---------------------------- |
| Duplicate size name | Not allowed within tenant    |
| Delete restriction  | Used sizes cannot be deleted |
| Disable allowed     | Yes                          |

---

# FEATURE 2 — Unit Management

## Objective

Manage all measurable units used in the platform.

---

# MVP Default Units

```text id="2m7zc6"
Piece
KG
Ton
Bag
```

---

# Features

### Create Unit

Fields:

* Unit Name
* Short Code

---

# Examples

| Name     | Code |
| -------- | ---- |
| Piece    | PCS  |
| Kilogram | KG   |
| Ton      | TON  |
| Bag      | BAG  |

---

# Business Rules

| Rule              | Description     |
| ----------------- | --------------- |
| Unit unique       | Per tenant      |
| Disable allowed   | Yes             |
| Delete restricted | If already used |

---

# FEATURE 3 — Material Type Management

## Objective

Manage raw material categories.

---

# MVP Default Materials

```text id="9dx7ne"
Cement
Fly Ash
Sand
Bheksi
```

---

# Features

### Create Material

Fields:

* Material Name
* Unit
* Description

---

# Business Rules

| Rule            | Description |
| --------------- | ----------- |
| Material unique | Per tenant  |
| Unit required   | Yes         |
| Disable allowed | Yes         |

---

# FEATURE 4 — Expense Category Management

## Objective

Manage business expense classifications.

---

# MVP Default Expense Categories

```text id="iwz0yl"
Diesel
Labour
Maintenance
Miscellaneous
```

---

# Features

### Create Expense Category

Fields:

* Category Name
* Description

---

# FEATURE 5 — Customer Master Management

## Objective

Manage customer master records used in sales and billing.

---

# Features

### Create Customer

Fields:

* Customer Name
* Mobile
* GSTIN
* Address
* District
* State

---

# Business Rules

| Rule             | Description                    |
| ---------------- | ------------------------------ |
| Mobile unique    | Optional but unique if present |
| GSTIN unique     | Optional but unique if present |
| Soft delete only | Yes                            |

---

# FEATURE 6 — Vendor Master Management

## Objective

Manage supplier/vendor records.

---

# Features

### Create Vendor

Fields:

* Vendor Name
* Mobile
* GSTIN
* Address

---

# FEATURE 7 — Master Synchronization Engine

## Objective

Provide fast offline-ready master access.

---

# Requirements

Master data must:

* preload after login
* cache locally
* sync in background

---

# Cached Masters

```text id="1u96y7"
Brick Sizes
Units
Materials
Expense Categories
Customers
Vendors
```

---

# 4. Non-Functional Requirements (NFR)

# 4.1 Performance

| Operation     | Target     |
| ------------- | ---------- |
| Master fetch  | < 200 ms   |
| Dropdown load | Instant    |
| Master sync   | Background |

---

# 4.2 Offline Support

Masters must:

* work offline
* support local cache
* sync automatically

---

# 4.3 Scalability

Architecture must support:

* thousands of customers
* thousands of vendors
* large master datasets

---

# 4.4 Security

Required:

* JWT auth
* tenant isolation
* request validation
* RBAC protection

---

# 4.5 Reliability

* duplicate-safe APIs
* transaction-safe writes
* audit logging

---

# 4.6 Maintainability

* modular services
* reusable repositories
* centralized validation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="zfx4oo"
backend/
└── src/
    ├── modules/
    │   ├── brick/
    │   ├── unit/
    │   ├── material/
    │   ├── expense-category/
    │   ├── customer/
    │   ├── vendor/
    │   └── master-sync/
```

---

# Example Module Structure

```text id="u4dbic"
brick/
├── brick.controller.ts
├── brick.service.ts
├── brick.repository.ts
├── brick.routes.ts
├── brick.validator.ts
├── brick.types.ts
└── brick.mapper.ts
```

---

# 5.2 Database Design

# brick_sizes

```text id="f9l9r3"
id
tenant_id
name
size_label
description
is_active
created_at
updated_at
```

---

# units

```text id="7ab03v"
id
tenant_id
name
code
is_active
created_at
updated_at
```

---

# material_types

```text id="a66i1u"
id
tenant_id
name
unit_id
description
is_active
created_at
updated_at
```

---

# expense_categories

```text id="4k2qgm"
id
tenant_id
name
description
is_active
created_at
updated_at
```

---

# customers

```text id="2x1p6q"
id
tenant_id
name
mobile
gstin
address
district
state
is_active
created_at
updated_at
```

---

# vendors

```text id="a1zc7v"
id
tenant_id
name
mobile
gstin
address
is_active
created_at
updated_at
```

---

# 5.3 API Design

# Brick APIs

| Method | Endpoint           |
| ------ | ------------------ |
| POST   | /api/v1/bricks     |
| GET    | /api/v1/bricks     |
| PATCH  | /api/v1/bricks/:id |
| DELETE | /api/v1/bricks/:id |

---

# Unit APIs

| Method | Endpoint      |
| ------ | ------------- |
| POST   | /api/v1/units |
| GET    | /api/v1/units |

---

# Material APIs

| Method | Endpoint          |
| ------ | ----------------- |
| POST   | /api/v1/materials |
| GET    | /api/v1/materials |

---

# Customer APIs

| Method | Endpoint              |
| ------ | --------------------- |
| POST   | /api/v1/customers     |
| GET    | /api/v1/customers     |
| PATCH  | /api/v1/customers/:id |

---

# Vendor APIs

| Method | Endpoint        |
| ------ | --------------- |
| POST   | /api/v1/vendors |
| GET    | /api/v1/vendors |

---

# Master Sync APIs

| Method | Endpoint                    |
| ------ | --------------------------- |
| GET    | /api/v1/master-sync         |
| GET    | /api/v1/master-sync/version |

---

# 5.4 API Response Standard

```json id="w4m1wl"
{
  "success": true,
  "message": "Brick size created successfully",
  "data": {}
}
```

---

# 5.5 Validation Rules

# Brick Size Validation

| Field          | Rule        |
| -------------- | ----------- |
| Name           | Required    |
| Size Label     | Required    |
| Duplicate Name | Not allowed |

---

# Customer Validation

| Field  | Rule                   |
| ------ | ---------------------- |
| Name   | Required               |
| Mobile | Optional, valid format |
| GSTIN  | Optional, valid GSTIN  |

---

# 5.6 Repository Pattern

Architecture:

```text id="4znl3t"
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

# 5.7 Audit Logging

All critical master changes must generate audit logs.

---

# Required Audit Actions

```text id="w7t4rv"
MASTER_CREATED
MASTER_UPDATED
MASTER_DISABLED
MASTER_DELETED
```

---

# 5.8 Frontend Folder Structure

```text id="9g8v1n"
frontend/
└── src/
    ├── modules/
    │   ├── brick/
    │   ├── unit/
    │   ├── material/
    │   ├── customer/
    │   ├── vendor/
    │   └── expense-category/
```

---

# Example Frontend Module

```text id="2gcr9w"
brick/
├── components/
├── services/
├── schemas/
├── hooks/
├── store/
└── types/
```

---

# 5.9 Frontend UX Design

# Design Rules

* mobile-first
* searchable dropdowns
* minimal typing
* reusable forms
* large touch-friendly inputs

---

# Example UX

Instead of typing:

```text id="g9d91i"
9 Inch Brick
```

User selects from:

* dropdown
* quick chip
* cached recent item

---

# 5.10 Offline-First Frontend Design

# Cached Data

Must cache:

* brick sizes
* units
* materials
* customers
* vendors

---

# Sync Strategy

```text id="yulb0z"
Local Cache
    ↓
Background Sync
    ↓
Update Local Store
```

---

# 5.11 State Management

| Type         | Tool            |
| ------------ | --------------- |
| Server state | React Query     |
| Form state   | React Hook Form |
| Global cache | Zustand         |

---

# 5.12 Security Design

Required:

* JWT middleware
* tenant isolation
* RBAC validation
* request sanitization
* secure APIs

---

# 5.13 Scalability Design

Architecture must support:

* large customer datasets
* future search indexing
* future pagination
* future elastic/global search

---

# 6. Production-Ready Notes

# Backend Must Use

* Prisma transactions
* centralized error handling
* Zod validation
* audit logging
* tenant-aware repositories
* indexed DB queries
* soft delete pattern

---

# Frontend Must Use

* reusable forms
* cached dropdowns
* loading skeletons
* optimistic UI updates
* offline cache strategy
* field-level validation

---


# 7. Module Completion Criteria

Module 2 is considered complete when:

* brick size management works
* default 9-inch and 8-inch bricks auto-create
* unit management works
* material management works
* expense category management works
* customer master works
* vendor master works
* offline master caching works
* audit logs work
* frontend fully integrated
* tenant isolation verified
* APIs tested
* production-grade validation implemented
