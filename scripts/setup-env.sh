#!/usr/bin/env sh
# Створює .env з .env.example для кожного сервісу (якщо .env ще немає)
# і генерує спільний JWT_SECRET_KEY для User та Business мікросервісів.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

SECRET=""
for name in user-microservice order-microservice; do
  if [ -f "$ROOT/$name/.env" ]; then
    SECRET="$(sed -n 's/^JWT_SECRET_KEY=//p' "$ROOT/$name/.env" | head -n 1)"
    [ -n "$SECRET" ] && break
  fi
done
[ -z "$SECRET" ] && SECRET="$(openssl rand -base64 48 | tr -d '\n')"

for name in messaging-queue-service user-microservice order-microservice api-gateway; do
  dir="$ROOT/$name"
  [ -f "$dir/.env.example" ] || continue
  if [ -f "$dir/.env" ]; then
    echo "[skip] $name/.env already exists"
    continue
  fi
  sed "s|^JWT_SECRET_KEY=.*|JWT_SECRET_KEY=$SECRET|" "$dir/.env.example" > "$dir/.env"
  echo "[ok]   $name/.env created"
done
