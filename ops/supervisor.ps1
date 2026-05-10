param(
  [int]$ApiPort = 8004,
  [int]$WebPort = 8005
)

$ErrorActionPreference = "Stop"

function Ok($msg) { Write-Host "[OK]  $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Fail($msg) { Write-Host "[FAIL] $msg" -ForegroundColor Red; exit 1 }

function PortFree($port) {
  $inUse = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  return -not $inUse
}

function StartLoggedProcess($name, $args, $logPath) {
  $cmd = "cmd.exe"
  $cmdArgs = "/c $args 1>>`"$logPath`" 2>&1"
  return Start-Process -FilePath $cmd -ArgumentList $cmdArgs -WindowStyle Hidden -PassThru
}

New-Item -ItemType Directory -Force -Path "logs" | Out-Null

if (-not (Test-Path "apps/api/.env")) { Fail "Missing apps/api/.env. Run setup.bat first." }
if (-not (Test-Path "apps/web/.env")) { Fail "Missing apps/web/.env. Run setup.bat first." }

if (-not (PortFree $ApiPort)) { Fail "API port $ApiPort in use" }
if (-not (PortFree $WebPort)) { Fail "Web port $WebPort in use" }

Ok "Ports available (API=$ApiPort WEB=$WebPort)"

Write-Host "[INFO] Validating Prisma client" -ForegroundColor Cyan
npm run db:generate | Out-Null

Write-Host "[INFO] Starting API" -ForegroundColor Cyan
$api = StartLoggedProcess "sm-api" "npm run dev:api" "logs\\api.log"

Write-Host "[INFO] Waiting for API live..." -ForegroundColor Cyan
& powershell -NoProfile -ExecutionPolicy Bypass -File "ops\\wait-http.ps1" -Url "http://localhost:$ApiPort/live" -TimeoutSeconds 60
if ($LASTEXITCODE -ne 0) { Fail "API did not become live. Check logs\\api.log" }
Ok "API live"

Write-Host "[INFO] Starting outbox worker" -ForegroundColor Cyan
$worker = StartLoggedProcess "sm-worker" "npm --workspace apps/api run worker:outbox" "logs\\worker.log"

Write-Host "[INFO] Starting web" -ForegroundColor Cyan
$web = StartLoggedProcess "sm-web" "npm run dev:web" "logs\\web.log"

Ok "Platform started"
Write-Host "API   http://localhost:$ApiPort" -ForegroundColor White
Write-Host "WEB   http://localhost:$WebPort" -ForegroundColor White
Write-Host "DOCS  http://localhost:$ApiPort/docs" -ForegroundColor White
Write-Host "READY http://localhost:$ApiPort/ready" -ForegroundColor White
Write-Host "Logs  logs\\api.log logs\\worker.log logs\\web.log" -ForegroundColor White

Write-Host "" 
Write-Host "[INFO] Supervisor running. Ctrl+C to stop." -ForegroundColor Cyan

$stop = $false
$handler = {
  $script:stop = $true
}
Register-EngineEvent PowerShell.Exiting -Action $handler | Out-Null

try {
  while (-not $stop) {
    Start-Sleep -Seconds 3
    if ($api.HasExited) { Fail "API exited (code=$($api.ExitCode)). Check logs\\api.log" }
    if ($web.HasExited) { Fail "Web exited (code=$($web.ExitCode)). Check logs\\web.log" }
    if ($worker.HasExited) {
      Warn "Worker exited (code=$($worker.ExitCode)); restarting..."
      $worker = StartLoggedProcess "sm-worker" "npm --workspace apps/api run worker:outbox" "logs\\worker.log"
    }
  }
} finally {
  Warn "Stopping services..."
  foreach ($p in @($worker, $web, $api)) {
    try { if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force } } catch { }
  }
}

