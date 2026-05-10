# Integration / E2E / Security / Reliability tests

This folder contains infra-backed validation suites intended to run against real services (Postgres, Redis, MailHog).

Structure:
- `tests/integration/` - API integration tests (readiness, auth, tenancy)
- `tests/e2e/` - end-to-end flows across API + worker(s)
- `tests/security/` - penetration-style tests (tenant spoofing, replay abuse)
- `tests/reliability/` - resilience tests (restarts, retries, outbox behavior)

Run locally (requires Docker):
1. `powershell -NoProfile -ExecutionPolicy Bypass -File ops/setup-infra.ps1 -Mode test`
2. `npm run test:integration`

