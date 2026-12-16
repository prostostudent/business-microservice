# Зупиняє всі сервіси. З параметром -Volumes також видаляє томи (дані MongoDB/RabbitMQ).
# Використання: .\scripts\stop-all.cmd   (або .\scripts\stop-all.cmd -Volumes)
param([switch]$Volumes)
$root = Split-Path -Parent $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  $dockerDir = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin'),
    (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin')
  ) | Where-Object { Test-Path (Join-Path $_ 'docker.exe') } | Select-Object -First 1
  if (-not $dockerDir) { throw 'Docker не знайдено. Встановіть і запустіть Docker Desktop.' }
  $env:Path = "$dockerDir;$env:Path"
}

$services = @('api-gateway', 'order-microservice', 'user-microservice', 'messaging-queue-service')
foreach ($name in $services) {
  $dir = Join-Path $root $name
  if (-not (Test-Path (Join-Path $dir 'docker-compose.yml'))) { continue }
  Write-Host "[down] $name"
  Push-Location $dir
  try {
    if ($Volumes) { docker compose down -v } else { docker compose down }
  } finally {
    Pop-Location
  }
}
