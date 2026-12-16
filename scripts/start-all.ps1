# Запускає всі бекенд-сервіси в Docker у правильному порядку.
# Використання: .\scripts\start-all.cmd   (з параметром -Prod — продакшн-образи)
# .cmd-обгортка потрібна, якщо у Windows PowerShell вимкнено виконання .ps1-скриптів.
param([switch]$Prod)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

& (Join-Path $PSScriptRoot 'setup-env.ps1')

# Термінал, відкритий до встановлення Docker Desktop, ще не має docker у PATH — шукаємо у стандартних теках
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  $dockerDir = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin'),
    (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin')
  ) | Where-Object { Test-Path (Join-Path $_ 'docker.exe') } | Select-Object -First 1
  if (-not $dockerDir) { throw 'Docker не знайдено. Встановіть і запустіть Docker Desktop.' }
  $env:Path = "$dockerDir;$env:Path"
}

# Спільна мережа для всіх мікросервісів
# (без перенаправлення stderr: у Windows PowerShell 5.1 воно з ErrorActionPreference=Stop перериває скрипт)
$network = docker network ls --filter 'name=^shop-network$' --format '{{.Name}}'
if ($LASTEXITCODE -ne 0) { throw 'Docker не відповідає. Переконайтеся, що Docker Desktop запущено.' }
if (-not $network) {
  docker network create shop-network | Out-Null
  Write-Host '[ok]   network shop-network created'
}

$services = @('messaging-queue-service', 'user-microservice', 'order-microservice', 'api-gateway')
foreach ($name in $services) {
  $dir = Join-Path $root $name
  if (-not (Test-Path (Join-Path $dir 'docker-compose.yml'))) { continue }
  Write-Host "[up]   $name"
  $files = @('-f', 'docker-compose.yml')
  if ($Prod -and (Test-Path (Join-Path $dir 'docker-compose.prod.yml'))) { $files += @('-f', 'docker-compose.prod.yml') }
  Push-Location $dir
  try {
    docker compose @files up -d --build
    if ($LASTEXITCODE -ne 0) { throw "docker compose failed for $name" }
  } finally {
    Pop-Location
  }
}

Write-Host ''
Write-Host 'API Gateway:          http://localhost:8080/api'
Write-Host 'User microservice:    http://localhost:8081'
Write-Host 'Business microservice: http://localhost:8082'
Write-Host 'RabbitMQ management:  http://localhost:15672'
Write-Host 'Web UI: cd web-ui; npm.cmd install; npm.cmd start  ->  http://localhost:4200'
