param(
  [switch]$ConfirmReset
)

$ErrorActionPreference = 'Stop'
$compose = (Resolve-Path (Join-Path $PSScriptRoot '../../infra/local/docker-compose.yml')).Path
$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path

if (-not $ConfirmReset) {
  throw 'This command is destructive and local-only. Re-run with -ConfirmReset.'
}

$volumes = @(docker compose -f $compose config --volumes)
if ($volumes -notcontains 'postgres-data') {
  throw "Unexpected local Compose volume configuration: $($volumes -join ', ')"
}

$volumeName = 'local_postgres-data'
$volumeJson = docker volume inspect $volumeName | ConvertFrom-Json
$labels = $volumeJson[0].Labels
if ($labels.'com.docker.compose.project' -ne 'local' -or $labels.'com.docker.compose.volume' -ne 'postgres-data') {
  throw "Refusing to reset an unverified Docker volume: $volumeName"
}

Push-Location $workspace
try {
  Write-Output "Resetting only the local PostgreSQL volume attached to $compose"
  docker compose -f $compose down -v
  docker compose -f $compose up -d

  $deadline = (Get-Date).AddSeconds(60)
  do {
    $health = docker inspect local-postgres-1 --format '{{.State.Health.Status}}'
    if ($health -eq 'healthy') { break }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $deadline)
  if ($health -ne 'healthy') { throw 'Local PostgreSQL did not become healthy.' }

  $env:DATABASE_URL = 'postgresql://mmc:mmc@localhost:5432/mmc'
  pnpm backend:migrate
  Write-Output 'Local test database reset and migrations applied.'
}
finally {
  Pop-Location
}
