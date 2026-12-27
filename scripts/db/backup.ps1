param([string]$OutputPath = "backups/mmc-$([DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')).dump")
$ErrorActionPreference = 'Stop'
if (-not $env:DATABASE_URL) { throw 'DATABASE_URL is required.' }
$parent = Split-Path -Parent $OutputPath
if ($parent) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
pg_dump --format=custom --no-owner --file=$OutputPath $env:DATABASE_URL
Write-Output "Database backup created: $OutputPath"
