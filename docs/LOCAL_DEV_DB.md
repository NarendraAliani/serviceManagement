# Local DB (Windows) — PostgreSQL + Prisma

## One-click (recommended)

1) `setup.bat`
2) `npm run dev` (or `app.bat`)

## Verification commands

- Check Postgres port:
  - `powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -LocalPort 5432"`
- Check DB env:
  - `type apps\\api\\.env | findstr DATABASE_URL`
- Prisma connectivity:
  - `npm run db:generate`
  - `npm run db:migrate`

## Troubleshooting

### P1001 Can't reach database server at localhost:5432

Steps:
1) Run `setup_postgres.bat`
2) If Docker is installed: run `docker compose -f infra\\docker-compose.yml up -d`
3) If using local PostgreSQL installer: ensure Windows service “PostgreSQL …” is running

### DATABASE_URL not found / invalid

- Ensure `apps\\api\\.env` contains:
  - `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/servicemanagement`

## Notes

- `setup_postgres.bat` prefers Docker Compose when Docker is available.
- If neither Docker nor PostgreSQL Windows service exists, the script will fail loudly with next steps.

