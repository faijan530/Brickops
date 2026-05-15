# BrickOps™ MVP

# Module 4 — Production Management & Finished Goods Inventory

## PRD + DLD (Production-Grade)

---

# 1. Module Overview

## Module Name

Module 4 — Production Management & Finished Goods Inventory

---

# Objective

This module manages:

* daily brick production
* manual material consumption
* labour tracking
* finished goods inventory
* damaged stock handling
* production history
* production visibility

This module acts as the operational bridge between:

```text id="ylm2q0"
Raw Material Inventory
        ↓
Production Entry
        ↓
Finished Goods Inventory
        ↓
Sales & Dispatch
```

---

# 2. Core Design Principles

---

# 2.1 Plant-Level Production

Production operations must remain:

* plant-specific
* isolated
* independently traceable

---

# 2.2 Inventory-Integrated Production

Production must automatically affect:

* raw material stock
* finished goods stock
* inventory ledger
* production ledger

---

# 2.3 Offline-First Production Operations

Production entry must work:

* without internet
* in rural environments
* during active production

---

# 2.4 Immutable Production History

Production history must remain:

* append-only
* chronological
* auditable
* immutable

---

# 2.5 Fast Operational UX

Supervisors should:

* complete entries quickly
* avoid repetitive typing
* use touch-friendly interfaces
* work with minimal training

---

# 2.6 Future Scalability

Architecture must support future:

* recipe engine
* machine tracking
* kiln management
* AI forecasting
* batch production

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Daily Production Entry

## Objective

Record daily production activities.

---

# Production Entry Fields

| Field             | Required |
| ----------------- | -------- |
| Plant             | Yes      |
| Brick Size        | Yes      |
| Production Date   | Yes      |
| Quantity Produced | Yes      |
| Shift             | Optional |
| Notes             | Optional |

---

# Example

```text id="7b0hrh"
Plant A
9 Inch Brick
10,000 PCS
```

---

# Business Rules

| Rule                   | Description |
| ---------------------- | ----------- |
| Quantity > 0           | Required    |
| Brick size required    | Yes         |
| Plant required         | Yes         |
| Future date restricted | Yes         |

---

# FEATURE 2 — Manual Material Consumption

## Objective

Track raw material consumption during production.

---

# MVP Decision

Material consumption remains:

* manual
* supervisor-controlled

in Module 4.

Recipe automation will come in Module 4A.

---

# Consumption Fields

| Field             | Required |
| ----------------- | -------- |
| Material          | Yes      |
| Quantity Consumed | Yes      |
| Unit              | Yes      |

---

# Example

```text id="x6rz2d"
Cement → 20 Bags
Fly Ash → 2 Tons
Sand → 1 Ton
```

---

# Inventory Impact

System automatically:

* deducts material stock
* creates inventory ledger entries

---

# Business Rules

| Rule                       | Description |
| -------------------------- | ----------- |
| Negative stock not allowed | Yes         |
| Consumption required       | Yes         |
| Transaction-safe deduction | Yes         |

---

# FEATURE 3 — Finished Goods Inventory

## Objective

Track finished brick inventory.

---

# Inventory Types

| Type                          |
| ----------------------------- |
| Available Stock               |
| Damaged Stock                 |
| Reserved Stock (future-ready) |

---

# Features

### Plant-Wise Finished Stock

Track:

* brick-wise stock
* available quantity
* damaged quantity

---

# Example

| Brick Type   | Stock      |
| ------------ | ---------- |
| 9 Inch Brick | 50,000 PCS |
| 8 Inch Brick | 32,000 PCS |

---

# FEATURE 4 — Production Ledger

## Objective

Maintain immutable production history.

---

# Ledger Entry Types

| Type          | Description             |
| ------------- | ----------------------- |
| PRODUCTION_IN | Finished goods produced |
| DAMAGE_OUT    | Damaged stock removed   |
| ADJUSTMENT    | Manual correction       |

---

# Functional Requirements

| Feature               | Supported |
| --------------------- | --------- |
| Immutable ledger      | Yes       |
| Chronological history | Yes       |
| Plant filtering       | Yes       |
| Brick filtering       | Yes       |

---

# FEATURE 5 — Labour & Contractor Tracking

## Objective

Track labour groups and wages.

---

# Labour Entry Fields

| Field                     | Required |
| ------------------------- | -------- |
| Labour Group / Contractor | Yes      |
| Work Date                 | Yes      |
| Wage Amount               | Yes      |
| Notes                     | Optional |

---

# Example

```text id="ch05by"
Ramesh Labour Group
Production Work
₹8,000
```

---

# FEATURE 6 — Damaged Brick Entry

## Objective

Track damaged finished goods.

---

# Damage Reasons

```text id="r8u2zk"
Broken during drying
Rain damage
Production defect
Transport handling damage
```

---

# Inventory Impact

System automatically:

* reduces finished stock
* creates production ledger entry

---

# FEATURE 7 — Production Dashboard

## Objective

Provide production visibility.

---

# Dashboard Widgets

Display:

* today production
* plant-wise production
* damaged stock summary
* finished stock summary
* labour cost summary

---

# FEATURE 8 — Offline Production Queue

## Objective

Support offline production operations.

---

# Offline Supported Features

| Operation              | Offline |
| ---------------------- | ------- |
| Production entry       | Yes     |
| Material consumption   | Yes     |
| Labour entry           | Yes     |
| Finished stock viewing | Cached  |

---

# Sync Flow

```text id="ktmn57"
Offline Production Entry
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

| Operation            | Target   |
| -------------------- | -------- |
| Production save      | < 1 sec  |
| Finished stock fetch | < 200 ms |
| Dashboard load       | < 2 sec  |

---

# 4.2 Offline Support

Supported offline:

* production entry
* material deduction
* labour entry
* cached inventory lookup

---

# 4.3 Scalability

Architecture must support:

* multiple plants
* large production history
* thousands of production entries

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

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="9rkhjq"
backend/
└── src/
    ├── modules/
    │   ├── production/
    │   ├── production-ledger/
    │   ├── material-consumption/
    │   ├── finished-stock/
    │   ├── labour/
    │   ├── damage-entry/
    │   └── production-sync/
```

---

# 5.2 Database Design

# productions

```text id="1l8s24"
id
tenant_id
plant_id
brick_size_id
production_date
shift
quantity_produced
notes
created_by
created_at
updated_at
```

---

# production_material_consumption

```text id="m7ft9m"
id
tenant_id
production_id
material_id
quantity_consumed
unit_id
created_at
```

---

# finished_goods_stock

```text id="4hnndh"
id
tenant_id
plant_id
brick_size_id
available_quantity
damaged_quantity
updated_at
```

---

# production_ledger

```text id="4zx6z7"
id
tenant_id
plant_id
brick_size_id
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

# labour_entries

```text id="z4opgn"
id
tenant_id
plant_id
labour_group_name
work_date
wage_amount
notes
created_by
created_at
```

---

# damaged_bricks

```text id="vfr5oq"
id
tenant_id
plant_id
brick_size_id
quantity
reason
notes
created_by
created_at
```

---

# 5.3 Production Transaction Flow

```text id="n5d68l"
Production Entry
      ↓
DB Transaction Start
      ↓
Create Production Record
      ↓
Deduct Raw Materials
      ↓
Create Material Ledger
      ↓
Increase Finished Stock
      ↓
Create Production Ledger
      ↓
Audit Log
      ↓
Commit Transaction
```

---

# 5.4 API Design

# Production APIs

| Method | Endpoint                |
| ------ | ----------------------- |
| POST   | /api/v1/productions     |
| GET    | /api/v1/productions     |
| GET    | /api/v1/productions/:id |

---

# Finished Stock APIs

| Method | Endpoint                       |
| ------ | ------------------------------ |
| GET    | /api/v1/finished-stock         |
| GET    | /api/v1/finished-stock/summary |

---

# Production Ledger APIs

| Method | Endpoint                               |
| ------ | -------------------------------------- |
| GET    | /api/v1/production-ledger              |
| GET    | /api/v1/production-ledger/:brickSizeId |

---

# Labour APIs

| Method | Endpoint               |
| ------ | ---------------------- |
| POST   | /api/v1/labour-entries |
| GET    | /api/v1/labour-entries |

---

# Damage APIs

| Method | Endpoint               |
| ------ | ---------------------- |
| POST   | /api/v1/damaged-bricks |

---

# 5.5 Frontend UX

# Production Entry UX

```text id="i9k8ik"
Select Brick Size
Enter Quantity

Add Material Consumption:
- Cement
- Fly Ash
- Sand

[Save Production]
```

---

# 6. Module Completion Criteria

Module 4 is complete when:

* production entry works
* manual material deduction works
* finished stock works
* production ledger works
* labour tracking works
* damaged stock handling works
* offline production queue works
* audit logging works
* frontend fully integrated
* production transactions are atomic
