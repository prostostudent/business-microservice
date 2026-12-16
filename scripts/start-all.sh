#!/usr/bin/env sh
# Запускає всі бекенд-сервіси в Docker у правильному порядку.
# Використання: ./scripts/start-all.sh [--prod]
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

sh "$ROOT/scripts/setup-env.sh"

docker network inspect shop-network >/dev/null 2>&1 || docker network create shop-network >/dev/null

for name in messaging-queue-service user-microservice order-microservice api-gateway; do
  dir="$ROOT/$name"
  [ -f "$dir/docker-compose.yml" ] || continue
  echo "[up]   $name"
  if [ "$1" = "--prod" ] && [ -f "$dir/docker-compose.prod.yml" ]; then
    (cd "$dir" && docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build)
  else
    (cd "$dir" && docker compose up -d --build)
  fi
done

echo ""
echo "API Gateway:           http://localhost:8080/api"
echo "User microservice:     http://localhost:8081"
echo "Business microservice: http://localhost:8082"
echo "RabbitMQ management:   http://localhost:15672"
echo "Web UI: cd web-ui && npm install && npm start  ->  http://localhost:4200"
