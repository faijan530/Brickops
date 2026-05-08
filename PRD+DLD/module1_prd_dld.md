1. Module Overview
Module Name
Module 1 — Authentication & Tenant Setup

Objective
This module establishes the foundational architecture of the entire BrickOps™ platform.

It is responsible for:

Authentication

Tenant onboarding

Multi-plant setup

Role-based access

Base platform governance

Security foundations

Offline-ready authentication support

Platform-level architecture setup

This module acts as the root dependency for all downstream modules.

2. Technology Stack
Layer

Technology

Backend

Node.js + TypeScript + Express.js

ORM

Prisma

Database

PostgreSQL

Frontend

Next.js (App Router)

UI

Tailwind CSS

Mobile

React Native (future-ready)

Auth

JWT

Validation

Zod

Logging

Pino

State Management

Zustand

API Client

Axios

Queue/Event Ready

BullMQ abstraction-ready

Caching Ready

Redis abstraction-ready

3. Architecture Design Principles
3.1 Monolithic Modular Architecture
The MVP will use:

Modular Monolith Architecture
Reason:

Faster MVP development

Easier deployment

Simpler debugging

Lower infra cost

Easier team onboarding

But internally structured as:



Controller
   ↓
Service
   ↓
Repository
   ↓
Prisma ORM
   ↓
PostgreSQL
Each module remains independently scalable.

3.2 SOLID Principles
All modules must follow:

Single Responsibility Principle

Open/Closed Principle

Dependency Inversion

Interface-driven architecture

3.3 SAGA-Ready Design
Even though MVP is monolithic, workflows must be event-ready.

Example:



Tenant Created
    ↓
Owner User Created
    ↓
Default Plant Created
    ↓
Roles Seeded
Future migration to distributed services must remain possible without rewriting business logic.

3.4 Offline-First Ready
Authentication and tenant configuration must support:

token persistence

cached session

retry-safe login flows

4. Product Requirements Document (PRD)
4.1 Features
FEATURE 1 — Tenant Registration
Objective
Allow brick factory owners to create their organization.

Functional Requirements
User can:
register business

create owner account

create first plant

Required Fields
Tenant
Business name

Business type

GSTIN (optional)

Mobile number

Email

Owner
Full name

Mobile

Email

Password

Plant
Plant name

Address

State

District

Business Rules
Rule

Description

Unique email

Owner email must be unique

Unique mobile

Mobile must be unique

Password encryption

Password must be hashed

Tenant isolation

Every tenant isolated

FEATURE 2 — Authentication
Objective
Secure login and session management.

Features
Login
Using:

email/password
OR

mobile/password

JWT Authentication
Access Token:

short expiry

Refresh Token:

longer expiry

Logout
invalidate session

clear refresh token

Session Persistence
User remains logged in on mobile.

FEATURE 3 — Role-Based Access Control (RBAC)
Objective
Restrict access based on role.

Default Roles
Role

Access

Owner

Full access

Manager

Operational control

Supervisor

Production access

Accountant

Billing & payments

Driver

Delivery access

Permission Model
Future-ready permission structure:



inventory.read
inventory.write
sales.create
billing.create
FEATURE 4 — Plant Management
Objective
Allow multi-plant management.

Features
Create Plant
plant name

location

contact details

Plant Switching
Users can switch active plant.

Plant Isolation
Inventory and operations remain plant-specific.

FEATURE 5 — Audit Logging
Objective
Track all critical actions.

Logs Required
login

logout

tenant creation

role updates

plant creation

Audit Format


User
Action
Timestamp
IP Address
Old Value
New Value
FEATURE 6 — Offline Session Support
Objective
Support unstable internet environments.

Requirements
App must:
cache auth token

cache user profile

cache plant info

Retry-safe login
Prevent duplicate login/session creation.

5. Non-Functional Requirements (NFR)
5.1 Performance
Operation

Target

Login

< 500 ms

Tenant registration

< 2 sec

Token validation

< 100 ms

5.2 Scalability
Architecture must support:

10,000+ tenants

future horizontal scaling

stateless API scaling

5.3 Security
Required
JWT auth

bcrypt password hashing

input validation

rate limiting

tenant isolation

secure headers

SQL injection protection

5.4 Reliability
retry-safe APIs

idempotent registration

transaction-safe onboarding

5.5 Maintainability
modular architecture

reusable services

strict folder boundaries

5.6 Observability
Required:

structured logs

request tracing

centralized error handling

6. Detailed Low-Level Design (DLD)
6.1 Backend Folder Structure


backend/
└── src/
    ├── modules/
    │   └── auth/
    │       ├── controller/
    │       ├── service/
    │       ├── repository/
    │       ├── dto/
    │       ├── validator/
    │       ├── routes/
    │       ├── middleware/
    │       ├── types/
    │       └── utils/
    │
    │   └── tenant/
    │       ├── controller/
    │       ├── service/
    │       ├── repository/
    │       ├── dto/
    │       ├── validator/
    │       ├── routes/
    │       └── utils/
    │
    ├── core/
    │   ├── prisma/
    │   ├── logger/
    │   ├── config/
    │   ├── middleware/
    │   ├── exceptions/
    │   ├── security/
    │   └── cache/
    │
    ├── shared/
    │   ├── constants/
    │   ├── enums/
    │   ├── helpers/
    │   ├── interfaces/
    │   └── utils/
    │
    ├── app.ts
    └── server.ts
6.2 Frontend Folder Structure


frontend/
└── src/
    ├── app/
    │   ├── login/
    │   ├── register/
    │   ├── dashboard/
    │   └── onboarding/
    │
    ├── components/
    │   ├── ui/
    │   ├── forms/
    │   ├── layout/
    │   └── auth/
    │
    ├── modules/
    │   ├── auth/
    │   └── tenant/
    │
    ├── services/
    │   ├── api/
    │   ├── auth/
    │   └── storage/
    │
    ├── store/
    │
    ├── hooks/
    ├── types/
    ├── lib/
    └── utils/
6.3 Database Design
Tables
tenants
Field

Type

id

UUID

name

varchar

gstin

varchar

mobile

varchar

email

varchar

created_at

timestamp

users
Field

Type

id

UUID

tenant_id

UUID

full_name

varchar

email

varchar

mobile

varchar

password_hash

varchar

role_id

UUID

created_at

timestamp

plants
Field

Type

id

UUID

tenant_id

UUID

name

varchar

address

text

state

varchar

district

varchar

roles
Field

Type

id

UUID

tenant_id

UUID

name

varchar

audit_logs
Field

Type

id

UUID

tenant_id

UUID

user_id

UUID

action

varchar

entity_type

varchar

entity_id

UUID

old_value

json

new_value

json

created_at

timestamp

6.4 API Design
Authentication APIs
Method

Endpoint

POST

/api/v1/auth/register

POST

/api/v1/auth/login

POST

/api/v1/auth/logout

POST

/api/v1/auth/refresh

Tenant APIs
Method

Endpoint

POST

/api/v1/tenants

GET

/api/v1/tenants/me

Plant APIs
Method

Endpoint

POST

/api/v1/plants

GET

/api/v1/plants

PATCH

/api/v1/plants/:id

6.5 Request Lifecycle


Route
  ↓
Validation Middleware
  ↓
Controller
  ↓
Service
  ↓
Repository
  ↓
Prisma
  ↓
PostgreSQL
6.6 Error Handling Design
Centralized error handler required.

Standard Error Format


{
  "success": false,
  "message": "Invalid credentials",
  "errorCode": "AUTH_INVALID"
}
6.7 Logging Design
Use:

Pino logger

Required Logs
Type

Required

API request logs

Yes

Error logs

Yes

Auth logs

Yes

Audit logs

Yes

Slow API logs

Yes

6.8 Security Design
Required
Helmet

CORS protection

Rate limiting

JWT verification middleware

Request sanitization

Secure password hashing

6.9 Prisma Design Rules
Required
soft delete support ready

indexed foreign keys

tenant_id on all business tables

transactional writes

6.10 Frontend Architecture
Design Pattern
Use:

Feature-first modular architecture

State Management
Type

Tool

Global auth state

Zustand

Server state

React Query

Form validation

React Hook Form + Zod

UI Principles
mobile-first

lightweight

reusable UI

low typing effort

operational simplicity

6.11 Offline-First Frontend Design
Cache Required
auth token

user profile

active plant

role permissions

Retry Mechanism
Failed requests:

queued locally

retried automatically

7. Module Completion Criteria
Module 1 is considered complete when:

tenant registration works

login/logout works

RBAC works

plant management works

audit logs work

JWT security works

frontend integrated

offline-ready auth persistence implemented

APIs tested

production-grade logging implemented

multi-tenant isolation verified