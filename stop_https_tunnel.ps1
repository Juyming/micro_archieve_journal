$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$overridePath = Join-Path $projectRoot 'wx_small_code_micro_archieve_journal\utils\local-dev-config.js'

$overrideContent = @"
const API_BASE_URL_OVERRIDE = '';

module.exports = {
  API_BASE_URL_OVERRIDE
};
"@

Set-Content -Path $overridePath -Value $overrideContent -Encoding utf8

$cloudflaredService = Get-Service -Name 'Cloudflared' -ErrorAction SilentlyContinue
if ($cloudflaredService -and $cloudflaredService.Status -eq 'Running') {
  try {
    Stop-Service -Name 'Cloudflared' -ErrorAction Stop
    Write-Host 'Stopped Cloudflared service.'
  } catch {
    Write-Host 'Could not stop Cloudflared service in the current shell. Run PowerShell as administrator if needed.'
  }
}

Write-Host 'Cleared mini program API override.'
