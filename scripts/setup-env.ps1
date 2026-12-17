# Створює .env з .env.example для кожного сервісу (якщо .env ще немає)
# і генерує спільний випадковий JWT_SECRET_KEY для User та Business мікросервісів.
# Якщо .env уже є, дописує до нього лише нові змінні з .env.example (наявні значення не змінюються).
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
    # Змінні, що з'явились у .env.example після створення .env
    $existingKeys = @(Select-String -Path $target -Pattern '^\s*([A-Za-z_][A-Za-z0-9_]*)=' | ForEach-Object { $_.Matches[0].Groups[1].Value })
    $missing = @(Get-Content -Encoding utf8 $example | Where-Object { $_ -match '^([A-Za-z_][A-Za-z0-9_]*)=' -and $existingKeys -notcontains $Matches[1] })
    if ($missing.Count -eq 0) {
      Write-Host "[skip] $name\.env already exists"
      continue
    }
    $lines = $missing | ForEach-Object { if ($_ -match '^JWT_SECRET_KEY=') { "JWT_SECRET_KEY=$secret" } else { $_ } }
    $text = [IO.File]::ReadAllText($target)
    $nl = if ($text -match "`r`n") { "`r`n" } else { "`n" }
    $prefix = if ($text.Length -gt 0 -and -not $text.EndsWith("`n")) { $nl } else { '' }
    $block = $prefix + $nl + '# Added from .env.example' + $nl + ($lines -join $nl) + $nl
    [IO.File]::AppendAllText($target, $block, (New-Object Text.UTF8Encoding $false))
    $keys = ($missing | ForEach-Object { ($_ -split '=', 2)[0] }) -join ', '
    Write-Host "[upd]  $name\.env: added $keys"
    continue
  }
  $content = Get-Content -Raw -Encoding utf8 $example
  $content = $content -replace '(?m)^JWT_SECRET_KEY=.*$', "JWT_SECRET_KEY=$secret"
  [IO.File]::WriteAllText($target, $content, (New-Object Text.UTF8Encoding $false))
  Write-Host "[ok]   $name\.env created"
}
