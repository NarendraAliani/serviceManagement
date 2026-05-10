param(
  [Parameter(Mandatory=$true)][int]$ApiPort,
  [Parameter(Mandatory=$true)][int]$WebPort
)

$ErrorActionPreference = "Stop"

function Ok($msg) { Write-Host "[OK]  $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Fail($msg) { Write-Host "[FAIL] $msg" -ForegroundColor Red; exit 1 }

function CmdExists($name) {
  $null -ne (Get-Command $name -ErrorAction SilentlyContinue)
}

function PortFree($port) {
  $inUse = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  return -not $inUse
}

function HttpOk($url) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Uri $url
    return $r.StatusCode -ge 200 -and $r.StatusCode -lt 300
  } catch { return $false }
}

Write-Host "Diagnostics" -ForegroundColor Cyan
Write-Host "----------" -ForegroundColor Cyan

if (CmdExists node) { Ok "node present: $(node -v)" } else { Fail "node not found" }
if (CmdExists npm) { Ok "npm present: $(npm -v)" } else { Fail "npm not found" }
if (CmdExists git) { Ok "git present" } else { Warn "git not found (push will be blocked)" }
if (CmdExists docker) { Ok "docker present" } else { Warn "docker not found (infra auto-start disabled)" }

if (PortFree $ApiPort) { Ok "API port $ApiPort is free" } else { Fail "API port $ApiPort is in use" }
if (PortFree $WebPort) { Ok "Web port $WebPort is free" } else { Fail "Web port $WebPort is in use" }

if (HttpOk "http://localhost:$ApiPort/live") { Ok "API live ok" } else { Warn "API live not reachable yet" }
if (HttpOk "http://localhost:$ApiPort/ready") { Ok "API ready ok" } else { Warn "API ready not reachable yet" }

