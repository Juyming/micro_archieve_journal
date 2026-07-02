$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$overridePath = Join-Path $projectRoot 'wx_small_code_micro_archieve_journal\utils\local-dev-config.js'
$fixedApiBaseUrl = 'https://api.microarchievement.online/api/v1'

$overrideContent = @"
const API_BASE_URL_OVERRIDE = '$fixedApiBaseUrl';

module.exports = {
  API_BASE_URL_OVERRIDE
};
"@

Set-Content -Path $overridePath -Value $overrideContent -Encoding utf8

$cloudflaredService = Get-Service -Name 'Cloudflared' -ErrorAction SilentlyContinue
if (-not $cloudflaredService) {
  throw 'Cloudflared service is not installed. Run the Cloudflare tunnel install command first.'
}

if ($cloudflaredService.Status -ne 'Running') {
  Start-Service -Name 'Cloudflared'
  Start-Sleep -Seconds 2
}

try {
  $localResponse = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/v1/users/me' -TimeoutSec 5
  $localStatus = [int]$localResponse.StatusCode
} catch {
  if ($_.Exception.Response) {
    $localStatus = [int]$_.Exception.Response.StatusCode
  } else {
    throw "Django local API is unreachable at http://127.0.0.1:8000 . Start the backend first."
  }
}

Write-Host ''
Write-Host "Fixed API base url configured: $fixedApiBaseUrl"
Write-Host "Cloudflared service status: $((Get-Service -Name 'Cloudflared').Status)"
Write-Host "Local Django API check status: $localStatus"
Write-Host ''
Write-Host 'Recompile the mini program before real-device debugging.'
Write-Host 'If the fixed domain still returns 502, check the Cloudflare tunnel Published application target.'
