param(
  [Parameter(Mandatory=$true)][string]$Url,
  [int]$TimeoutSeconds = 45
)

$ErrorActionPreference = "Stop"
$start = Get-Date
while ($true) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Uri $Url
    if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 300) { exit 0 }
  } catch { }
  if (((Get-Date) - $start).TotalSeconds -ge $TimeoutSeconds) { exit 1 }
  Start-Sleep -Seconds 1
}

