param([switch]$StopDatabase)
$ErrorActionPreference = 'Stop'
$composeFile = Join-Path $PSScriptRoot '..\..\infra\local\docker-compose.yml'

function Invoke-Checked([string]$Command, [string[]]$Arguments) {
  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Command failed with exit code $LASTEXITCODE" }
}

Write-Output 'Starting the local PostgreSQL service...'
Invoke-Checked 'docker' @('compose', '-f', $composeFile, 'up', '-d', 'postgres')
try {
  $ready = $false
  1..30 | ForEach-Object {
    if (-not $ready) {
      docker compose -f $composeFile exec -T postgres pg_isready -U mmc -d mmc *> $null
      if ($LASTEXITCODE -eq 0) { $ready = $true } else { Start-Sleep -Seconds 2 }
    }
  }
  if (-not $ready) { throw 'Local PostgreSQL did not become ready within 60 seconds.' }

  $env:DATABASE_URL = 'postgresql://mmc:mmc@localhost:5432/mmc'
  $env:OIDC_ISSUER = 'https://identity.example.invalid/realms/mmc'
  $env:OIDC_JWKS_URL = 'https://identity.example.invalid/realms/mmc/protocol/openid-connect/certs'
  $env:OIDC_AUDIENCE = 'mmc-api'
  Invoke-Checked 'pnpm' @('backend:migrate')
  Invoke-Checked 'pnpm' @('backend:openapi:export')
  Invoke-Checked 'pnpm' @('backend:openapi:validate')
  Invoke-Checked 'pnpm' @('backend:typecheck')
  Invoke-Checked 'pnpm' @('backend:lint')
  Invoke-Checked 'pnpm' @('backend:test')
  Invoke-Checked 'pnpm' @('backend:test:integration')
  Invoke-Checked 'pnpm' @('backend:build')
  Write-Output 'Local backend verification passed.'
} finally {
  if ($StopDatabase) {
    docker compose -f $composeFile down
  } else {
    Write-Output 'PostgreSQL remains running. Re-run with -StopDatabase to stop it.'
  }
}
