# Module 8 — Dashboard & Reports

## PRD + DLD 

---

# 1. Module Overview

## Module Name

Module 8 — Dashboard & Reports

---

# Objective

This module provides:

* operational visibility
* financial visibility
* inventory analytics
* production analytics
* sales analytics
* multi-plant monitoring
* business reporting

This module acts as the centralized business intelligence layer for BrickOps™.

---

# 2. Core Design Principles

---

# 2.1 Real-Time Operational Visibility

Owners and managers must instantly see:

* production
* sales
* inventory
* expenses
* outstanding balances

from one centralized dashboard.

---

# 2.2 Multi-Plant Visibility

The system must support:

* plant-wise monitoring
* consolidated business reports
* operational comparison

---

# 2.3 Offline Dashboard Access

Recently viewed dashboard data must remain accessible:

* without internet
* during field operations
* during low-connectivity conditions

---

# 2.4 Fast Data Rendering

Dashboard screens must:

* load quickly
* avoid heavy blocking queries
* use caching
* support pagination

---

# 2.5 Role-Based Visibility

Different roles should see different dashboards.

Example:

| Role       | Visibility            |
| ---------- | --------------------- |
| Owner      | Full business         |
| Manager    | Plant operations      |
| Accountant | Financial data        |
| Supervisor | Production visibility |

---

# 2.6 Future Scalability

Architecture must support future:

* AI forecasting
* predictive analytics
* anomaly detection
* profitability analysis
* executive dashboards

without redesign.

---

# 3. Product Requirements Document (PRD)

# 3.1 Features

---

# FEATURE 1 — Business Dashboard

## Objective

Provide centralized operational visibility.

---

# Dashboard Widgets

Display:

* today production
* today sales
* pending dispatches
* customer outstanding
* vendor payable
* expense summary
* low stock alerts

---

# Example Dashboard

```text id="7u2g9x"
Today's Production → 50,000 Bricks

Today's Sales → ₹1,80,000

Vendor Payable → ₹4,50,000

Customer Outstanding → ₹7,20,000
```

---

# FEATURE 2 — Production Reports

## Objective

Generate production analytics.

---

# Report Types

| Report                       |
| ---------------------------- |
| Daily Production Report      |
| Plant-Wise Production Report |
| Brick-Wise Production Report |
| Damaged Stock Report         |

---

# Filters

Supports:

* date range
* plant
* brick size

---

# FEATURE 3 — Inventory Reports

## Objective

Provide inventory visibility.

---

# Inventory Reports

| Report                   |
| ------------------------ |
| Raw Material Inventory   |
| Finished Goods Inventory |
| Stock Movement Report    |
| Low Stock Report         |

---

# Features

Display:

* current stock
* movement history
* low stock alerts

---

# FEATURE 4 — Sales Reports

## Objective

Generate sales analytics.

---

# Sales Reports

| Report               |
| -------------------- |
| Daily Sales Report   |
| Monthly Sales Report |
| Dispatch Report      |
| Invoice Report       |

---

# Filters

Supports:

* customer
* plant
* date range
* sales status

---

# FEATURE 5 — Financial Reports

## Objective

Provide financial visibility.

---

# Financial Reports

| Report                      |
| --------------------------- |
| Vendor Payable Report       |
| Customer Outstanding Report |
| Expense Summary Report      |
| Payment Collection Report   |

---

# Features

Display:

* pending balances
* payment history
* receivable summary
* payable summary

---

# FEATURE 6 — Plant-Wise Analytics

## Objective

Compare operational performance across plants.

---

# Analytics

Display:

* plant production
* plant sales
* plant expense
* plant profitability (future-ready)

---

# Example

| Plant   | Sales | Expense |
| ------- | ----- | ------- |
| Plant A | ₹5L   | ₹3L     |
| Plant B | ₹4L   | ₹2.8L   |

---

# FEATURE 7 — Low Stock & Alert Dashboard

## Objective

Warn operators about critical business events.

---

# Alert Types

| Alert                    |
| ------------------------ |
| Low Material Stock       |
| Pending Dispatch         |
| Overdue Customer Payment |
| Vendor Payable Pending   |

---

# FEATURE 8 — Export & Printable Reports

## Objective

Allow report sharing and printing.

---

# Export Formats

| Format         |
| -------------- |
| PDF            |
| Printable View |

---

# FEATURE 9 — Offline Dashboard Cache

## Objective

Provide cached dashboard visibility.

---

# Cached Data

Must cache:

* recent dashboard data
* recent reports
* recent alerts

---

# Sync Flow

```text id="w3j2pl"
Dashboard Viewed
        ↓
Data Cached Locally
        ↓
Offline Access Available
```

---

# FEATURE 10 — Role-Based Dashboard Access

## Objective

Restrict visibility based on user role.

---

# Example

| Role       | Access             |
| ---------- | ------------------ |
| Owner      | Full reports       |
| Manager    | Plant reports      |
| Supervisor | Production reports |
| Accountant | Financial reports  |

---

# 4. Non-Functional Requirements (NFR)

# 4.1 Performance

| Operation         | Target   |
| ----------------- | -------- |
| Dashboard load    | < 2 sec  |
| Report generation | < 3 sec  |
| Summary API       | < 500 ms |

---

# 4.2 Offline Support

Supported offline:

* cached dashboard
* cached reports
* cached alerts

---

# 4.3 Scalability

Architecture must support:

* large report history
* multiple plants
* high transaction volumes

---

# 4.4 Reliability

Required:

* cached report fallback
* retry-safe sync
* accurate aggregated data

---

# 4.5 Security

Required:

* JWT authentication
* RBAC validation
* tenant isolation
* report access restrictions

---

# 4.6 Maintainability

Required:

* modular reporting services
* reusable aggregators
* centralized query builders
* analytics separation

---

# 5. Detailed Low-Level Design (DLD)

# 5.1 Backend Folder Structure

```text id="ptf3k9"
backend/
└── src/
    ├── modules/
    │   ├── dashboard/
    │   ├── analytics/
    │   ├── reports/
    │   ├── alerts/
    │   ├── exports/
    │   └── dashboard-sync/
```

---

# Example Module Structure

```text id="p0zk8u"
dashboard/
├── dashboard.controller.ts
├── dashboard.service.ts
├── dashboard.repository.ts
├── dashboard.routes.ts
├── dashboard.types.ts
└── dashboard.mapper.ts
```

---

# 5.2 Database Design

# dashboard_cache

```text id="mq7ij2"
id
tenant_id
user_id
dashboard_type
cache_payload
generated_at
expires_at
```

---

# alerts

```text id="uvfd9e"
id
tenant_id
alert_type
reference_type
reference_id
message
severity
is_resolved
created_at
```

---

# report_exports

```text id="qv2lqz"
id
tenant_id
report_type
generated_by
file_url
generated_at
```

---

# 5.3 Dashboard Aggregation Flow

```text id="t1q0u6"
Production Data
Sales Data
Expense Data
Inventory Data
Financial Data
        ↓
Aggregation Layer
        ↓
Dashboard Summary
        ↓
Cache Layer
        ↓
Frontend Dashboard
```

---

# 5.4 API Design

# Dashboard APIs

| Method | Endpoint                  |
| ------ | ------------------------- |
| GET    | /api/v1/dashboard/summary |
| GET    | /api/v1/dashboard/alerts  |

---

# Report APIs

| Method | Endpoint                   |
| ------ | -------------------------- |
| GET    | /api/v1/reports/production |
| GET    | /api/v1/reports/sales      |
| GET    | /api/v1/reports/inventory  |
| GET    | /api/v1/reports/financial  |
| GET    | /api/v1/reports/expenses   |

---

# Export APIs

| Method | Endpoint                   |
| ------ | -------------------------- |
| GET    | /api/v1/reports/export/pdf |

---

# Alert APIs

| Method | Endpoint                   |
| ------ | -------------------------- |
| GET    | /api/v1/alerts             |
| PATCH  | /api/v1/alerts/:id/resolve |

---

# 5.5 Validation Rules

# Dashboard Validation

| Field       | Rule     |
| ----------- | -------- |
| Tenant      | Required |
| Role Access | Required |

---

# Report Validation

| Field        | Rule           |
| ------------ | -------------- |
| Date Range   | Required       |
| Plant Access | RBAC validated |

---

# 5.6 Repository Pattern

Architecture:

```text id="i4x4ju"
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

# 5.7 Query Optimization Design

# Required Optimizations

* indexed aggregation queries
* report pagination
* caching layer
* lightweight dashboard APIs
* optimized joins

---

# Recommended Indexes

| Table           | Index                      |
| --------------- | -------------------------- |
| productions     | plant_id + production_date |
| sales           | plant_id + sales_date      |
| expenses        | plant_id + expense_date    |
| customer_ledger | customer_id + created_at   |

---

# 5.8 Audit Logging

# Required Audit Actions

```text id="q6g5d0"
DASHBOARD_VIEWED
REPORT_GENERATED
REPORT_EXPORTED
ALERT_RESOLVED
```

---

# 5.9 Frontend Folder Structure

```text id="m7d1tw"
frontend/
└── src/
    ├── modules/
    │   ├── dashboard/
    │   ├── analytics/
    │   ├── reports/
    │   ├── alerts/
    │   └── exports/
```

---

# Example Frontend Module

```text id="v4o9nb"
dashboard/
├── components/
├── services/
├── hooks/
├── store/
├── charts/
└── types/
```

---

# 5.10 Frontend UX Design

# Design Principles

* mobile-first
* clean summary cards
* fast loading dashboards
* skeleton loaders
* touch-friendly charts

---

# Dashboard UX

```text id="l0y4sm"
Today's Production → 50,000 PCS

Today's Sales → ₹1,80,000

Pending Dispatches → 12

Low Stock Alerts → 3
```

---

# Reports UX

```text id="esjlwm"
Select Report Type
Select Date Range
Select Plant

[Generate Report]
```

---

# 5.11 Offline-First Frontend Design

# Cached Data

Must cache:

* dashboard summary
* recent reports
* recent alerts

---

# Offline Support

Users can:

* view recent reports
* view cached analytics
* access recent alerts

offline.

---

# 5.12 State Management

| Type            | Tool            |
| --------------- | --------------- |
| Server state    | React Query     |
| Dashboard cache | Zustand         |
| Filters/forms   | React Hook Form |

---

# 5.13 Security Design

Required:

* JWT validation
* RBAC report filtering
* tenant-aware queries
* export permission validation

---

# 5.14 Scalability Design

Architecture must support:

* high report generation volume
* future BI integration
* AI forecasting systems
* multi-region scaling

---

# 6. Production-Ready Notes

# Backend Must Use

* optimized aggregation queries
* indexed reporting tables
* caching layer
* centralized error handling
* tenant-aware repositories
* idempotent exports

---

# Frontend Must Use

* loading skeletons
* lazy-loaded reports
* paginated tables
* mobile-first Tailwind UI
* cached dashboard rendering

---

# 7. Future-Ready Extensions

Architecture must support future:

* AI business forecasting
* profitability engine
* predictive analytics
* anomaly detection
* executive dashboards
* WhatsApp report sharing

without major refactoring.

---

# 8. Module Completion Criteria

Module 8 is considered complete when:

* dashboard summary works
* production reports work
* inventory reports work
* sales reports work
* financial reports work
* plant analytics work
* alerts work
* PDF exports work
* offline dashboard cache works
* role-based visibility works
* frontend fully integrated
* aggregation queries optimized
* tenant isolation verified
* APIs tested
* production-grade validation implemented
