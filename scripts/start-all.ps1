# Запускає всі бекенд-сервіси в Docker у правильному порядку.
# Використання: .\scripts\start-all.ps1   (з параметром -Prod — продакшн-образи)
param([switch]$Prod)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

& (Join-Path $PSScriptRoot 'setup-env.ps1')

# Спільна мережа для всіх мікросервісів
docker network inspect shop-network *> $null
if ($LASTEXITCODE -ne 0) {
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
Write-Host 'Web UI: cd web-ui; npm install; npm start  ->  http://localhost:4200'
