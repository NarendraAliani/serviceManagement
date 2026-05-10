@echo off
setlocal enabledelayedexpansion

REM ============================================================
REM ServiceManagement - One-click setup
REM ============================================================

set "API_PORT=8004"
set "WEB_PORT=8005"
set "USE_DOCKER_INFRA=0"
set "USE_TEST_INFRA=0"

set "ROOT=%~dp0"
cd /d "%ROOT%"

REM Args
:parse_args
if "%~1"=="" goto args_done
if /I "%~1"=="--docker" (set "USE_DOCKER_INFRA=1" & shift & goto parse_args)
if /I "%~1"=="--docker-test" (set "USE_DOCKER_INFRA=1" & set "USE_TEST_INFRA=1" & shift & goto parse_args)
shift
goto parse_args
:args_done

for /f "delims=" %%i in ('powershell -NoProfile -Command "$PSVersionTable.PSVersion.ToString()"') do set "PSVER=%%i"

echo.
echo ============================================================
echo  ServiceManagement Setup
echo  API  : http://localhost:%API_PORT%
echo  WEB  : http://localhost:%WEB_PORT%
echo  PS   : %PSVER%
echo ============================================================
echo.

REM Requirements checks (node/npm required; docker/git recommended)
where node >nul 2>nul || (echo [FAIL] node not found & exit /b 1)
where npm >nul 2>nul || (echo [FAIL] npm not found & exit /b 1)

if not exist "logs" mkdir "logs" >nul
if not exist "uploads" mkdir "uploads" >nul
if not exist "temp" mkdir "temp" >nul
if not exist "cache" mkdir "cache" >nul

REM Env bootstrap
if not exist "apps\api\.env" (
  echo [INFO] Creating apps\api\.env from template
  copy /y "apps\api\.env.example" "apps\api\.env" >nul || exit /b 1
)
if not exist "apps\web\.env" (
  echo [INFO] Creating apps\web\.env from template
  copy /y "apps\web\.env.example" "apps\web\.env" >nul || exit /b 1
)

REM Validate required env (JWT secret length)
for /f "delims=" %%i in ('powershell -NoProfile -Command "(Get-Content apps/api/.env | ? { $_ -match '^JWT_SECRET=' } | Select-Object -First 1)"') do set "JWTLINE=%%i"
for /f "tokens=1* delims==" %%a in ("!JWTLINE!") do set "JWTSECRET=%%b"
if "!JWTSECRET!"=="change-me" (
  echo [WARN] apps\api\.env JWT_SECRET is default; generating a new secret...
  for /f "delims=" %%s in ('powershell -NoProfile -Command "[Convert]::ToBase64String((1..48 | %% {Get-Random -Max 256})) -replace '[^a-zA-Z0-9]','' | Select-Object -First 1"') do set "NEWJWT=%%s"
  powershell -NoProfile -Command "(Get-Content apps/api/.env) -replace '^JWT_SECRET=.*','JWT_SECRET=!NEWJWT!' | Set-Content -Encoding utf8 apps/api/.env" || exit /b 1
  echo [OK] JWT_SECRET updated
)

REM Port conflicts
powershell -NoProfile -ExecutionPolicy Bypass -File "ops\diag.ps1" -ApiPort %API_PORT% -WebPort %WEB_PORT%
if errorlevel 1 exit /b 1

echo.
echo [STEP] Installing dependencies
call npm install || exit /b 1

echo.
echo [STEP] Prisma generate
call npm run db:generate || exit /b 1

echo.
echo [STEP] Infrastructure bootstrap (Postgres/Redis/MailHog)
if "%USE_DOCKER_INFRA%"=="1" (
  set "INFRA_MODE=dev"
  if "%USE_TEST_INFRA%"=="1" set "INFRA_MODE=test"
  powershell -NoProfile -ExecutionPolicy Bypass -File "ops\\setup-infra.ps1" -ProjectRoot "%cd%" -Mode !INFRA_MODE! || exit /b 1
) else (
  call setup_postgres.bat || exit /b 1
)

echo.
echo [STEP] Prisma migrate (requires Postgres connectivity)
for /f "delims=" %%i in ('powershell -NoProfile -Command "(Get-Content apps/api/.env | ? { $_ -match '^DATABASE_URL=' } | Select-Object -First 1)"') do set "DBLINE=%%i"
for /f "tokens=1* delims==" %%a in ("!DBLINE!") do set "DATABASE_URL=%%b"
if "!DATABASE_URL!"=="" (
  echo [FAIL] apps\api\.env DATABASE_URL is missing
  exit /b 1
)
call npm run db:migrate || (
  echo [FAIL] Prisma migrate failed. Ensure Postgres is reachable from DATABASE_URL.
  exit /b 1
)

echo.
echo [STEP] Seed RBAC permissions/roles
call npm run db:seed || exit /b 1

echo.
echo [STEP] Lint + unit tests
call npm run lint || exit /b 1
call npm run test || exit /b 1

echo.
echo [STEP] Setup complete. Run app.bat to start the platform.
echo.
exit /b 0
