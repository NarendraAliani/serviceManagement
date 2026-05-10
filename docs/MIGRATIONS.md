# Migrations & Rollout Plan

## Principles

- Backward compatible DB changes first (additive, nullable) before code that depends on them.
- Every migration includes an explicit rollback note.
- Tenant-scoped unique constraints to prevent cross-tenant collisions.

## Phases

1) Foundations: tenancy, users, roles, audit/outbox
2) Garage ops: vehicles, job cards, assignments
3) Billing: invoices, payments
4) Inventory: parts, stock movements
5) Notifications: outbox worker + Telegram

## One-click ops

- `setup.bat` runs generate/migrate/seed and validation gates (lint/tests).
- `app.bat` starts API/Web/worker under a supervisor and performs liveness checks.
