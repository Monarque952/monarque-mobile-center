$ErrorActionPreference = 'Stop'

$securePassword = Read-Host 'Mot de passe SMTP Hostinger (saisie masquée)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $env:MMC_SMTP_HOST = 'smtp.hostinger.com'
    $env:MMC_SMTP_PORT = '465'
    $env:MMC_SMTP_SECURE = 'true'
    $env:MMC_SMTP_REQUIRE_TLS = 'true'
    $env:MMC_SMTP_USER = 'contact@monarquegrp.com'
    $env:MMC_SMTP_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    pnpm --filter @mmc/mmc-core smtp:verify
}
finally {
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    Remove-Item Env:MMC_SMTP_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:MMC_SMTP_USER -ErrorAction SilentlyContinue
    Remove-Item Env:MMC_SMTP_HOST -ErrorAction SilentlyContinue
    Remove-Item Env:MMC_SMTP_PORT -ErrorAction SilentlyContinue
    Remove-Item Env:MMC_SMTP_SECURE -ErrorAction SilentlyContinue
    Remove-Item Env:MMC_SMTP_REQUIRE_TLS -ErrorAction SilentlyContinue
}
