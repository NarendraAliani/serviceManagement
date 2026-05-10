param(
  [string]$ProjectRoot = "D:\ServiceManagement",
  [ValidateSet("dev", "test")]
  [string]$Mode = "dev",
  [int]$Retries = 60,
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

function WaitHealthy($serviceName, $composeFile) {
  for ($i = 1; $i -le $Retries; $i++) {
    $id = (& docker compose -f $composeFile ps -q $serviceName).Trim()
    if ($id) {
      $status = (& docker inspect -f "{{.State.Health.Status}}" $id 2>$null).Trim()
      if ($status -eq "healthy") { Ok "$serviceName is healthy"; return $true }
    }
    Start-Sleep -Seconds $RetryDelaySeconds
  }
  return $false
}

if (-not (CmdExists "docker")) { Fail "docker not found. Install Docker Desktop or run without -Mode $Mode." }

$compose = if ($Mode -eq "test") { "infra\docker-compose.test.yml" } else { "infra\docker-compose.yml" }

Info "Starting infra via docker compose ($Mode)..."
Push-Location $ProjectRoot
try {
  & docker compose -f $compose up -d | Out-Null
} finally {
  Pop-Location
}

if (-not (WaitHealthy "postgres" $compose)) { Fail "postgres did not become healthy" }
if (-not (WaitHealthy "redis" $compose)) { Fail "redis did not become healthy" }
if (-not (WaitHealthy "mailhog" $compose)) { Fail "mailhog did not become healthy" }

Ok "Infra is healthy"

