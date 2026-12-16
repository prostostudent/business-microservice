# Створює .env з .env.example для кожного сервісу (якщо .env ще немає)
# і генерує спільний випадковий JWT_SECRET_KEY для User та Business мікросервісів.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$services = @('messaging-queue-service', 'user-microservice', 'order-microservice', 'api-gateway')
$bytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = [Convert]::ToBase64String($bytes)

# Якщо один із сервісів уже має .env із секретом — використовуємо його, щоб секрети збігалися
foreach ($name in @('user-microservice', 'order-microservice')) {
  $existing = Join-Path $root "$name\.env"
  if (Test-Path $existing) {
    $line = Select-String -Path $existing -Pattern '^JWT_SECRET_KEY=(.+)$' | Select-Object -First 1
    if ($line) { $secret = $line.Matches[0].Groups[1].Value; break }
  }
}

foreach ($name in $services) {
  $dir = Join-Path $root $name
  $example = Join-Path $dir '.env.example'
  $target = Join-Path $dir '.env'
  if (-not (Test-Path $example)) { continue }
  if (Test-Path $target) {
    Write-Host "[skip] $name\.env already exists"
    continue
  }
  $content = Get-Content -Raw -Encoding utf8 $example
  $content = $content -replace '(?m)^JWT_SECRET_KEY=.*$', "JWT_SECRET_KEY=$secret"
  [IO.File]::WriteAllText($target, $content, (New-Object Text.UTF8Encoding $false))
  Write-Host "[ok]   $name\.env created"
}
