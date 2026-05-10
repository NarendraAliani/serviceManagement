# Architecture (Target + Incremental)

## First principles (why this shape)

- **Multi-tenancy is a security boundary**: tenant identity must be resolved early and enforced everywhere (API, DB, queues, storage).
- **Auditable operations**: garages are operational businesses; every mutation needs traceability (who/when/what/why).
- **Event-ready**: notifications, analytics, integrations (accounting/WhatsApp/push) require asynchronous patterns.
- **Modular domains**: avoid a CRUD monolith by separating domains and using explicit contracts.

## System map

Modules (initial):
- Identity & Access: users, roles, permissions, JWT, sessions.
- Tenancy: tenant resolution + isolation policies.
- Garage Ops: job cards, mechanic assignment, parts/tools usage.
- Billing: invoices, payments, taxes, ledger export hooks.
- Inventory: parts stock, low-stock alerts.
- Notifications: Telegram first, channel-agnostic provider model.
- Audit & Outbox: append-only audit + reliable event dispatch.

## Clean boundaries (API)

Each module has:
- `domain`: entities/value objects (pure, no IO)
- `app`: use-cases (business workflows)
- `infra`: db/email/telegram implementations
- `http`: routes + request/response mapping

Platform modules implemented first (Phase-2):
- Identity (sessions, login/logout, refresh rotation, email verification, password reset)
- RBAC (roles/permissions, deny-by-default enforcement)
- Tenants (onboarding, slug resolution, settings/branding, subscription-ready fields)
- Notifications (templates + outbox + Telegram provider + worker)

## Tenancy (isolation strategy)

Chosen baseline: **single Postgres database, shared schema, tenant_id on all tenant-owned rows**.

Enforcement:
- API resolves tenant_id and passes it into use-cases explicitly.
- Repositories always require `{ tenantId }`.
- Database constraints/indexes ensure tenant-scoped uniqueness.

Future:
- Optional per-tenant database (enterprise) by swapping repository adapters.

## Reliability patterns

- **Outbox** table for events (invoice created, job card status changed, low stock).
- Worker later reads outbox and delivers to Telegram/email/SMS.
- Retries + idempotency keys.
