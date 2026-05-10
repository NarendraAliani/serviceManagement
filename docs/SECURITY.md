# Security (STRIDE + Controls)

## Threat model (STRIDE highlights)

- **Spoofing**: forged tenant header / token -> enforce JWT validation + tenant membership checks.
- **Tampering**: unauthorized data mutation -> RBAC + row-level tenant scoping + audit log.
- **Repudiation**: disputes on edits -> immutable audit events + correlation IDs.
- **Information disclosure**: cross-tenant access -> tenantId required in repos + constraints + tests.
- **Denial of service**: brute force / high request rate -> rate limiting + request size limits.
- **Elevation of privilege**: role misconfig -> explicit permissions, deny-by-default.

## Baseline controls (in scaffold)

- Central request id + structured logging
- Input validation via Zod
- JWT auth hooks (stub) + authorization hooks (stub)
- Audit + outbox hooks (stub)

## Dependency risk (current state)

The initial scaffold uses Fastify v4 and Vitest tooling which may report vulnerabilities in transitive deps.
We intentionally **do not** auto-apply `npm audit fix --force` because it would upgrade to breaking major versions.
Use Dependabot PRs to upgrade deliberately with test coverage.

Update: the scaffold has been upgraded to **Fastify v5** + **@fastify/jwt v10** to remove the previously reported
critical JWT advisory chain. Remaining `npm audit` findings are currently moderate and mostly tooling-related.
