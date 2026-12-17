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
  serviceName: 'user-service',
  production: env.PRODUCTION === 'true',
  host: env.HOST || '0.0.0.0',
  port: toInt(env.API_PORT, 8800),
  applicationUrl: env.APPLICATION_URL || 'http://localhost:4200',
  // Ключ службових ендпоінтів /admin/* (заголовок X-Admin-Key); порожній — ендпоінти вимкнені
  adminApiKey: env.ADMIN_API_KEY || '',

  db: {
    // Повний рядок підключення (опційно) має пріоритет над окремими параметрами
    uri: env.DB_URI || '',
    host: env.DB_HOST || 'localhost',
    port: toInt(env.DB_PORT, 27017),
    name: env.DB_NAME || 'user_service',
    user: env.DB_USER || '',
    password: env.DB_PASSWORD || ''
  },

  jwt: {
    secret: env.JWT_SECRET_KEY,
    issuer: env.JWT_ISSUER || 'shop-user-service',
    audience: env.JWT_AUDIENCE || 'shop-clients',
    // Час життя access-токена (формат бібліотеки jsonwebtoken: 900, "15m", "1h")
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
    // Час життя refresh-токена в днях
    refreshExpiresInDays: toInt(env.JWT_REFRESH_EXPIRES_IN_DAYS, 7)
  },

  amq: {
    host: env.RABBITMQ_HOST || 'localhost',
    port: toInt(env.RABBITMQ_PORT, 5672),
    vhost: env.RABBITMQ_VHOST || '/',
    user: env.RABBITMQ_USERNAME || 'guest',
    password: env.RABBITMQ_PASSWORD || 'guest',
    exchange: env.RABBITMQ_EXCHANGE || 'shop.events',
    // Власна черга сервісу та події Бізнес мікросервісу, на які вона підписана
    queue: 'user-service.events',
    bindings: ['order.*', 'orders.*']
  }
}
