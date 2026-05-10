param(
  [string]$ProjectRoot = "D:\ServiceManagement",
  [string]$DbName = "servicemanagement",
  [string]$DbUser = "postgres",
  [string]$DbPassword = "postgres",
  [string]$DbHost = "localhost",
  [int]$DbPort = 5432,
  [int]$Retries = 20,
  [int]$RetryDelaySeconds = 2
)

$ErrorActionPreference = "Stop"

function Ok($msg) { Write-Host "[OK]  $msg" -ForegroundColor Green }
function Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Fail($msg) { Write-Host "[FAIL] $msg" -ForegroundColor Red; exit 1 }

function CmdExists($name) {
  $null -ne (Get-Command $name -ErrorAction SilentlyContinue)
}

function IsPortListening($port) {
  $c = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  return [bool]$c
}

function WaitPort($port, $name) {
  for ($i = 1; $i -le $Retries; $i++) {
    if (IsPortListening $port) { Ok "$name port $port is listening"; return $true }
    Start-Sleep -Seconds $RetryDelaySeconds
  }
  return $false
}

function EnsureEnvDatabaseUrl($databaseUrl) {
  $apiEnv = Join-Path $ProjectRoot "apps\api\.env"
  $rootEnv = Join-Path $ProjectRoot ".env"

  if (-not (Test-Path $apiEnv)) {
    $tmpl = Join-Path $ProjectRoot "apps\api\.env.example"
    if (-not (Test-Path $tmpl)) { Fail "Missing template $tmpl" }
    Copy-Item -Force $tmpl $apiEnv
    Info "Created $apiEnv from template"
  }

  $content = Get-Content $apiEnv -ErrorAction SilentlyContinue
  if ($content -match '^DATABASE_URL=') {
    $content = $content -replace '^DATABASE_URL=.*', "DATABASE_URL=$databaseUrl"
  } else {
    $content += "DATABASE_URL=$databaseUrl"
  }
  Set-Content -Encoding utf8 -Path $apiEnv -Value $content
  Ok "Updated $apiEnv DATABASE_URL"

  Set-Content -Encoding utf8 -Path $rootEnv -Value "DATABASE_URL=$databaseUrl"
  Ok "Wrote $rootEnv"
}

function EnsureDatabaseWithPsql($databaseUrl) {
  if (-not (CmdExists "psql")) { return $false }
  $env:PGPASSWORD = $DbPassword

  $probe = & psql "$databaseUrl" -v ON_ERROR_STOP=1 -c "SELECT 1;" 2>$null
  if ($LASTEXITCODE -eq 0) { Ok "psql connectivity ok"; return $true }

  $adminUrl = "postgresql://${DbUser}@${DbHost}:$DbPort/postgres"
  Info "Ensuring database '$DbName' exists via psql..."
  & psql "$adminUrl" -v ON_ERROR_STOP=1 -c "SELECT 1 FROM pg_database WHERE datname = '$DbName';" | Out-Null
  if ($LASTEXITCODE -ne 0) { return $false }

  $exists = & psql "$adminUrl" -t -A -v ON_ERROR_STOP=1 -c "SELECT 1 FROM pg_database WHERE datname = '$DbName';"
  if ($exists -match '^1$') {
    Ok "Database '$DbName' already exists"
    return $true
  }

  & psql "$adminUrl" -v ON_ERROR_STOP=1 -c "CREATE DATABASE $DbName;" | Out-Null
  if ($LASTEXITCODE -ne 0) { return $false }
  Ok "Created database '$DbName'"
  return $true
}

function TryStartWindowsPostgresService() {
  $services = Get-Service | Where-Object { $_.Name -match '^postgresql' -or $_.DisplayName -match 'PostgreSQL' }
  if (-not $services) { return $false }

  foreach ($svc in $services) {
    if ($svc.Status -ne "Running") {
      Info "Starting Windows service: $($svc.Name)"
      try { Start-Service -Name $svc.Name -ErrorAction Stop } catch { }
    }
  }

  return (WaitPort $DbPort "PostgreSQL")
}

function TryDockerCompose() {
  if (-not (CmdExists "docker")) { return $false }
  Info "Docker detected; starting infra via docker compose..."
  Push-Location $ProjectRoot
  try {
    & docker compose -f "infra\docker-compose.yml" up -d | Out-Null
  } finally {
    Pop-Location
  }
  return (WaitPort $DbPort "PostgreSQL")
}

Info "Postgres bootstrap"
Info "Target: ${DbHost}:$DbPort db=$DbName user=$DbUser"

$databaseUrl = "postgresql://${DbUser}:${DbPassword}@${DbHost}:$DbPort/$DbName"
EnsureEnvDatabaseUrl $databaseUrl

if (IsPortListening $DbPort) {
  Ok "PostgreSQL already listening on $DbPort"
} else {
  if (TryDockerCompose) {
    Ok "PostgreSQL started via Docker"
  } elseif (TryStartWindowsPostgresService) {
    Ok "PostgreSQL started via Windows service"
  } else {
    Warn "PostgreSQL is not installed/running and Docker is not available."
    Warn "Install PostgreSQL (recommended: pgAdmin/EDB installer) OR install Docker Desktop."
    Warn "After install, re-run: setup_postgres.bat"
    Fail "Cannot start PostgreSQL automatically on this machine."
  }
}

if (-not (WaitPort $DbPort "PostgreSQL")) { Fail "PostgreSQL did not become ready on port $DbPort" }

if (EnsureDatabaseWithPsql $databaseUrl) {
  Ok "Database check/create complete"
} else {
  Warn "psql not available; database create step skipped."
  Warn "Prisma migrations may still create schema, but database must exist and be reachable."
}

Ok "Postgres bootstrap complete"
