'use strict'

if (process.env.PRODUCTION !== 'true') {
  require('dotenv').config({ quiet: true })
}

const env = process.env

function toInt (value, fallback) {
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? fallback : parsed
}

function trimSlash (url) {
  return String(url).replace(/\/+$/, '')
}

module.exports = {
  serviceName: 'api-gateway',
  production: env.PRODUCTION === 'true',
  host: env.HOST || '0.0.0.0',
  port: toInt(env.API_PORT, 8800),

  // Адреси, з яких браузер може звертатися до API (через кому)
  corsOrigins: (env.APPLICATION_URL || 'http://localhost:4200')
    .split(',')
    .map(origin => trimSlash(origin.trim()))
    .filter(Boolean),

  services: {
    user: {
      name: 'user-service',
      url: trimSlash(env.USER_SERVICE_API_URL || 'http://localhost:8081')
    },
    business: {
      name: 'order-service',
      url: trimSlash(env.BUSINESS_SERVICE_API_URL || 'http://localhost:8082')
    }
  },

  // Скільки чекати на відповідь мікросервісу
  proxyTimeoutMs: toInt(env.PROXY_TIMEOUT_MS, 10000),
  healthTimeoutMs: toInt(env.HEALTH_TIMEOUT_MS, 3000)
}
