# Module 4A — Production Recipe & Auto Consumption Engine

## PRD + DLD (Production-Grade)

---

# 1. Module Overview

## Module Name

Module 4A — Production Recipe & Auto Consumption Engine

---

# Objective

This module manages:

* production recipes
* automatic material calculation
* auto-filled consumption entries
* production formulas
* manual override support

This module acts as the intelligent production layer.

---

# 2. Core Design Principles

---

# 2.1 Recipe-Based Production

Material consumption must never be hardcoded.

Instead:

```text id="7z4q67"
Brick Type
      ↓
Recipe
      ↓
Auto Consumption Calculation
```

---

# 2.2 Tenant-Specific Recipes

Each tenant may use different material mixtures.

Recipes must remain:

* tenant-specific
* configurable
* editable

---

# 2.3 Auto + Manual Hybrid Model

System must support BOTH:

| Mode             | Supported |
| ---------------- | --------- |
| Auto Calculation | Yes       |
| Manual Override  | Yes       |

This is critical because actual consumption varies daily.

---

# 2.4 Future Scalability

Architecture must support:

* multiple recipes
* seasonal recipes
* plant-wise recipes
* AI optimization
* batch costing

without redesign.

---

# 3. Product Requirements Document (PRD)

# FEATURE 1 — Production Recipe Management

## Objective

Define material consumption formulas per brick type.

---

# Recipe Fields

| Field       | Required |
| ----------- | -------- |
| Recipe Name | Yes      |
| Brick Size  | Yes      |
| Is Default  | Yes      |

---

# FEATURE 2 — Recipe Material Configuration

## Objective

Define per-brick material consumption.

---

# Fields

| Field                 | Required |
| --------------------- | -------- |
| Material              | Yes      |
| Consumption Per Brick | Yes      |
| Unit                  | Yes      |

---

# Example

| Brick        | Material | Per Brick  |
| ------------ | -------- | ---------- |
| 9 Inch Brick | Cement   | 0.002 Bag  |
| 9 Inch Brick | Fly Ash  | 0.0002 Ton |

---

# FEATURE 3 — Auto Consumption Calculation

## Objective

Automatically calculate material usage during production entry.

---

# Example Flow

```text id="8ut5g9"
Quantity Produced = 10,000
        ↓
Recipe Loaded
        ↓
Cement = 20 Bags
Fly Ash = 2 Tons
```

---

# Formula

```text id="gmy4tx"
Total Consumption =
Per Brick Formula × Produced Quantity
```

---

# FEATURE 4 — Manual Override Support

## Objective

Allow supervisors to edit calculated values.

---

# Example

```text id="6kjlwm"
Auto:
Cement = 20 Bags

Supervisor Edited:
Cement = 22 Bags
```

---

# Business Rules

| Rule               | Description |
| ------------------ | ----------- |
| Override allowed   | Yes         |
| Audit log required | Yes         |
| Recipe mandatory   | Yes         |

---

# FEATURE 5 — Production Cost Estimation

## Objective

Calculate estimated production cost.

---

# Example

| Material | Cost   |
| -------- | ------ |
| Cement   | ₹8,000 |
| Fly Ash  | ₹3,000 |

---

# Final Calculation

```text id="i0e6t0"
Total Production Cost
Cost Per Brick
```

---

# FEATURE 6 — Recipe Versioning (Future-Ready)

## Objective

Support future recipe history tracking.

---

# Future Support

* seasonal recipe changes
* historical costing
* production comparison

---

# 4. Detailed Low-Level Design (DLD)

# 4.1 Backend Folder Structure

```text id="jjy0n9"
backend/
└── src/
    ├── modules/
    │   ├── production-recipe/
    │   ├── recipe-material/
    │   ├── auto-consumption/
    │   └── production-cost/
```

---

# 4.2 Database Design

# production_recipes

```text id="qf75if"
id
tenant_id
brick_size_id
name
is_default
created_at
updated_at
```

---

# production_recipe_materials

```text id="tx8woa"
id
tenant_id
recipe_id
material_id
consumption_per_unit
unit_id
created_at
```

---

# production_cost_snapshots

```text id="g5cl9t"
id
tenant_id
production_id
total_material_cost
cost_per_brick
created_at
```

---

# 4.3 Auto Calculation Flow

```text id="xsk32r"
Production Quantity Entered
        ↓
Load Default Recipe
        ↓
Calculate Material Consumption
        ↓
Auto Fill Fields
        ↓
Supervisor Review
        ↓
Optional Manual Edit
        ↓
Save Production
```

---

# 4.4 API Design

# Recipe APIs

| Method | Endpoint                       |
| ------ | ------------------------------ |
| POST   | /api/v1/production-recipes     |
| GET    | /api/v1/production-recipes     |
| PATCH  | /api/v1/production-recipes/:id |

---

# Auto Calculation APIs

| Method | Endpoint                           |
| ------ | ---------------------------------- |
| POST   | /api/v1/auto-consumption/calculate |

---

# 4.5 Frontend UX

# Production Entry UX

```text id="cx5jfv"
Select Brick Type
Enter Quantity

Auto Calculated:
- Cement → 20 Bags
- Fly Ash → 2 Tons

Editable Fields

[Save Production]
```

---

# 4.6 Future-Ready Extensions

Architecture must support:

* AI recipe optimization
* wastage analysis
* batch costing
* profitability engine
* automatic material planning

without major refactoring.

---

# 4.7 Module Completion Criteria

Module 4A is complete when:

* recipe management works
* auto calculation works
* auto-filled consumption works
* manual override works
* cost estimation works
* frontend fully integrated
* audit logging works
* production integration works
