param(
  [string]$ApiBaseUrl = 'http://localhost:3001',
  [string]$WebBaseUrl = 'http://localhost:3000'
)

$ErrorActionPreference = 'Stop'
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$email = "full-stack-smoke-$stamp@example.invalid"
$password = 'FullStackSmoke!2026'

function Invoke-Api([string]$Method, [string]$Path, $Body = $null) {
  $parameters = @{
    Method = $Method
    Uri = "$ApiBaseUrl$Path"
    WebSession = $session
    ContentType = 'application/json'
    UseBasicParsing = $true
    ErrorAction = 'Stop'
  }
  if ($null -ne $Body) { $parameters.Body = $Body | ConvertTo-Json -Depth 10 -Compress }
  try {
    $response = Invoke-WebRequest @parameters
    return [pscustomobject]@{ Status = [int]$response.StatusCode; Body = $response.Content }
  } catch {
    if ($_.Exception.Response) {
      return [pscustomobject]@{ Status = [int]$_.Exception.Response.StatusCode.value__; Body = $null }
    }
    throw
  }
}

function Assert-Status($Response, [int]$Expected, [string]$Name) {
  if ($Response.Status -ne $Expected) { throw "$Name returned HTTP $($Response.Status), expected $Expected." }
  Write-Output "PASS $Name ($Expected)"
}

function Assert-WebRoute([string]$Path) {
  $response = Invoke-WebRequest -Uri "$WebBaseUrl$Path" -UseBasicParsing -ErrorAction Stop
  if ([int]$response.StatusCode -ne 200) { throw "Frontend route $Path returned HTTP $($response.StatusCode)." }
  Write-Output "PASS frontend $Path (200)"
}

Assert-Status (Invoke-Api 'GET' '/health/live') 200 'API live health'
Assert-Status (Invoke-Api 'GET' '/health/ready') 200 'API ready health'
Assert-Status (Invoke-Api 'POST' '/v1/auth/register' @{ displayName = 'Full Stack Smoke'; email = $email; password = $password }) 201 'register'

$sql = "SELECT payload->>'emailBody' FROM outbox_events WHERE event_type='AUTH_EMAIL_VERIFICATION_REQUESTED' ORDER BY created_at DESC LIMIT 1;"
$emailBody = ((docker compose -f infra/local/docker-compose.yml exec -T postgres psql -U mmc -d mmc -At -c $sql) | Out-String)
$tokenMatch = [regex]::Match($emailBody, 'token=([^\r\n ]+)')
if (-not $tokenMatch.Success) { throw 'Email verification token was not found in the local outbox.' }
$token = [uri]::UnescapeDataString($tokenMatch.Groups[1].Value.Trim())

Assert-Status (Invoke-Api 'POST' '/v1/auth/email-verification/confirm' @{ token = $token }) 201 'email verification'
Assert-Status (Invoke-Api 'POST' '/v1/auth/login' @{ email = $email; password = $password }) 201 'login'
Assert-Status (Invoke-Api 'GET' '/v1/me') 200 'session'
Assert-Status (Invoke-Api 'GET' '/v1/me/permissions') 200 'permissions'

$device = Invoke-Api 'POST' '/v1/devices' @{ category = 'SMARTPHONE'; brand = 'Smoke'; model = 'Local-1'; description = 'Synthetic full-stack CRUD' }
Assert-Status $device 201 'device create'
$deviceId = ($device.Body | ConvertFrom-Json).id
Assert-Status (Invoke-Api 'PATCH' "/v1/devices/$deviceId" @{ model = 'Local-1-Pro'; description = 'Updated synthetic CRUD' }) 200 'device update'
Assert-Status (Invoke-Api 'GET' '/v1/devices') 200 'device list'

$serviceCase = Invoke-Api 'POST' '/v1/service-cases' @{ deviceId = $deviceId; caseType = 'REPAIR'; title = 'Full-stack smoke case'; problemDescription = 'Synthetic issue' }
Assert-Status $serviceCase 201 'service case create'
$caseId = ($serviceCase.Body | ConvertFrom-Json).id
Assert-Status (Invoke-Api 'PATCH' "/v1/service-cases/$caseId" @{ title = 'Full-stack smoke case updated' }) 200 'service case update'
Assert-Status (Invoke-Api 'GET' "/v1/service-cases/$caseId") 200 'service case detail'
Assert-Status (Invoke-Api 'POST' '/v1/me/conversation/messages' @{ kind = 'TEXT'; clientMessageId = "smoke-$stamp"; body = 'Synthetic full-stack message' }) 201 'message create'
Assert-Status (Invoke-Api 'GET' '/v1/me/conversation/messages') 200 'message thread'
Assert-Status (Invoke-Api 'GET' '/v1/notifications') 200 'notification list'
Assert-Status (Invoke-Api 'DELETE' "/v1/devices/$deviceId") 200 'device archive'
Assert-Status (Invoke-Api 'GET' "/v1/service-cases/$caseId") 200 'historical case after archive'

foreach ($route in @('/', '/login', '/verify-email', '/reset-password', '/devices', '/interventions', '/messages', '/notifications', '/quotes', '/warranty', '/profile')) {
  Assert-WebRoute $route
}

Assert-Status (Invoke-Api 'DELETE' '/v1/me/account' @{ confirmation = 'CLOTURER' }) 200 'close synthetic account'
Write-Output 'Full-stack smoke passed without exposing credentials or sending a real notification.'
