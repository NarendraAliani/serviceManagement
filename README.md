# ServiceManagement — Multi-tenant Vehicle Service & Garage Platform

Production-grade, API-first, multi-tenant Vehicle Service & Garage Management Platform.

## What this repo contains (initial scaffold)

- `apps/api`: TypeScript API (Fastify) with clean modular boundaries, tenant isolation hooks, RBAC hooks, audit/outbox hooks.
- `packages/shared`: Shared types/utilities (no runtime coupling).
- `packages/db`: Prisma schema + migrations (Postgres), tenant-aware normalized model.
- `infra`: Local Docker compose (Postgres/Redis/MailHog) and operational notes.
- `docs`: Architecture, database (ERD + Mermaid), security/threat model, migration plan.

## Quickstart (local)

Prereqs:
- Node.js 20+
- Docker Desktop

1) Start infra:
```bash
docker compose -f infra/docker-compose.yml up -d
```

2) Install deps:
```bash
npm install
```

3) Configure env:
```bash
copy apps\\api\\.env.example apps\\api\\.env
```

Or use the one-click scripts:
- `setup.bat`
- `app.bat` (or `npm run dev`)

4) Create DB schema:
```bash
npm run db:migrate
```

5) Run API:
```bash
npm run dev:api
```

API health:
- `GET http://localhost:8004/health`

## Tenancy (current)

Tenant resolution is header-based in the scaffold:
- `x-tenant-id: <uuid>`

Roadmap includes subdomain-based tenancy and stronger isolation policies.

## Notifications

Telegram is the mandatory first channel. Scaffold includes a provider interface and a Telegram implementation placeholder.

## Contributing

See:
- `docs/ARCHITECTURE.md`
- `docs/SECURITY.md`
- `docs/MIGRATIONS.md`
