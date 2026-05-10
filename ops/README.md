# Ops scripts

This folder contains operator tooling used by `setup.bat` and `app.bat`.

Infra helpers:
- `ops/setup-infra.ps1` brings up Docker infra (`infra/docker-compose.yml` or `infra/docker-compose.test.yml`) and fails fast if unhealthy.
