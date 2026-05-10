# Stabilization Risk Report (Platform Phase)

Scope: identity/auth, tenancy, RBAC, notifications/outbox, launchers, ops, dependencies.

## Summary checklist

- [x] API port pinned to 8004
- [x] One-click scripts (`setup.bat`, `app.bat`)
- [x] Liveness/Readiness endpoints (`/live`, `/ready`)
- [x] Fastify v5 + @fastify/jwt v10 upgrade (removes critical JWT chain previously flagged)
- [x] RBAC seeding deterministic
- [x] CSRF mitigation added for cookie-backed refresh/logout
- [ ] Integration tests (DB/Redis/worker) still missing
- [ ] Lease-based outbox claiming (SKIP LOCKED) pending for multi-worker safety
- [ ] Structured log format + correlation propagation across worker pending

## Risk table

| Area | Severity | Root cause | Repro steps | Impact | Recommended fix | Long-term concern |
|---|---:|---|---|---|---|---|
| Tenancy allowlist | High | Route allowlist uses string matching on `req.url` | Hit a new bootstrap endpoint not on allowlist | Operator/user blocked or accidental bypass if patterns drift | Centralize allowlist matcher and test it; enforce by route hooks | As modules grow, string-based allowlists drift |
| Refresh/logout CSRF | High | Cookie-backed endpoints lacked CSRF defense | Cross-site POST to refresh/logout | Session manipulation risk | Double-submit CSRF token (cookie + header) | If switching to cross-site auth, revisit SameSite strategy |
| Outbox double-processing | High | Worker previously claimed by read-then-update without atomic condition | Run multiple workers; race | Duplicate notifications | Conditional claim update + (future) SKIP LOCKED + leases | Multi-region and scaling need robust claiming |
| Cross-package coupling in seed | Medium | DB seed imported RBAC definitions from API module | Change API path breaks seed | Setup fragility | Move RBAC contract to shared package | Keep seeds stable across refactors |
| Dependency audit | Medium | Moderate advisories in dev tooling | `npm audit` | Potential dev-server exposure | Controlled dependency upgrades + CI gate for criticals | Toolchain drift over time |
| Setup/app scripts portability | Medium | Windows batch + PowerShell assumptions | Run on non-Windows | Operator friction | Provide Linux/Mac equivalents later | Multi-platform developer onboarding |
| Observability gaps | Medium | Logs are file-based, not structured JSON with requestId everywhere | Diagnose incident | Slower support | Standardize logger fields and worker correlation IDs | Production support requires consistent traces |

## Remediation plan (ordered)

1) Add DB/Redis-backed integration tests (docker-compose) for `/ready`, login/refresh rotation, outbox send.
2) Implement lease-based outbox claiming (`FOR UPDATE SKIP LOCKED`) + dead-letter preparation.
3) Add structured logging schema (json) + ensure requestId propagates into worker logs and outbox payload metadata.
4) Add tenant penetration tests (cross-tenant membership, forged headers, token replay attempts).

