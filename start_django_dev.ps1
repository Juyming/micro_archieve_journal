$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $projectRoot 'micro_achievement_journal'

Write-Host 'Starting Django on 0.0.0.0:8000 ...'
Set-Location $backendDir
python manage.py runserver 0.0.0.0:8000
