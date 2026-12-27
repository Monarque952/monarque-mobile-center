param([Parameter(Mandatory=$true)][string]$BackupPath)
$ErrorActionPreference = 'Stop'
if (-not $env:DATABASE_URL) { throw 'DATABASE_URL is required.' }
if ($env:ALLOW_DATABASE_RESTORE -ne 'true') { throw 'Refusing restore: set ALLOW_DATABASE_RESTORE=true explicitly.' }
pg_restore --clean --if-exists --no-owner --dbname=$env:DATABASE_URL $BackupPath
Write-Output "Database backup restored: $BackupPath"
