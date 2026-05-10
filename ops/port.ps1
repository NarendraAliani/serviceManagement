param([Parameter(Mandatory=$true)][int]$Port)
$ErrorActionPreference = "Stop"
$inUse = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
if ($inUse) { exit 1 }
exit 0

