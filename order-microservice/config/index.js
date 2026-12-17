'use strict'

// Змінні оточення: у Docker їх передає docker-compose (env_file),
// при локальному запуску — читаємо з файлу .env
if (process.env.PRODUCTION !== 'true') {
  require('dotenv').config({ quiet: true })
}

const env = process.env

function toInt (value, fallback) {
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? fallback : parsed
}

module.exports = {
  serviceName: 'order-service',
  production: env.PRODUCTION === 'true',
  host: env.HOST || '0.0.0.0',
  port: toInt(env.API_PORT, 8800),
  applicationUrl: env.APPLICATION_URL || 'http://localhost:4200',
  // Ключ службових ендпоінтів /admin/* (заголовок X-Admin-Key); порожній — ендпоінти вимкнені
  adminApiKey: env.ADMIN_API_KEY || '',
  // Заповнити каталог демонстраційними товарами, якщо він порожній
  seedProducts: env.SEED_PRODUCTS !== 'false',

  // Імітація доставки: кожне замовлення отримує випадковий час доставки в межах [minSec, maxSec]
  // і проходить статуси new → processing → shipped → delivered
  delivery: {
    simulation: env.DELIVERY_SIMULATION !== 'false',
    minSec: toInt(env.DELIVERY_MIN_SEC, 30),
    maxSec: toInt(env.DELIVERY_MAX_SEC, 120),
    // Як часто фоновий процес перевіряє замовлення, яким настав час змінити статус
    tickMs: toInt(env.DELIVERY_TICK_MS, 2000)
  },

  // Імітація постачальника: товар, що закінчився, поповнюється по 1 од. кожні випадкові
  // [minSec, maxSec] секунд, доки залишок не повернеться до початкового
  restock: {
    simulation: env.RESTOCK_SIMULATION !== 'false',
    minSec: toInt(env.RESTOCK_MIN_SEC, 30),
    maxSec: toInt(env.RESTOCK_MAX_SEC, 120),
    tickMs: toInt(env.RESTOCK_TICK_MS, 2000)
  },

  db: {
    uri: env.DB_URI || '',
    host: env.DB_HOST || 'localhost',
    port: toInt(env.DB_PORT, 27017),
    name: env.DB_NAME || 'order_service',
    user: env.DB_USER || '',
    password: env.DB_PASSWORD || ''
  },

  // JWT видає Користувацький мікросервіс; тут він лише перевіряється
  jwt: {
    secret: env.JWT_SECRET_KEY,
    issuer: env.JWT_ISSUER || 'shop-user-service',
    audience: env.JWT_AUDIENCE || 'shop-clients'
  },

  amq: {
    host: env.RABBITMQ_HOST || 'localhost',
    port: toInt(env.RABBITMQ_PORT, 5672),
    vhost: env.RABBITMQ_VHOST || '/',
    user: env.RABBITMQ_USERNAME || 'guest',
    password: env.RABBITMQ_PASSWORD || 'guest',
    exchange: env.RABBITMQ_EXCHANGE || 'shop.events',
    // Власна черга сервісу та події Користувацького мікросервісу, на які вона підписана
    queue: 'order-service.events',
    bindings: ['customer.*']
  }
}
