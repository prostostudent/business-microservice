#!/usr/bin/env sh
# Зупиняє всі сервіси. З параметром --volumes також видаляє томи (дані MongoDB/RabbitMQ).
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

for name in api-gateway order-microservice user-microservice messaging-queue-service; do
  dir="$ROOT/$name"
  [ -f "$dir/docker-compose.yml" ] || continue
  echo "[down] $name"
  if [ "$1" = "--volumes" ]; then
    (cd "$dir" && docker compose down -v)
  else
    (cd "$dir" && docker compose down)
  fi
done
