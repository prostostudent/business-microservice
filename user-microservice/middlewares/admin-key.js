'use strict'

const crypto = require('node:crypto')
const config = require('../config')
const HttpError = require('../utils/http-error')

/**
 * Захист службових ендпоінтів (/admin/*): заголовок X-Admin-Key має збігатися з ADMIN_API_KEY.
 * Якщо ключ не задано, службові ендпоінти вимкнені (404).
 * Через API Gateway ці маршрути недоступні: шлюз проксує лише /auth, /customers, /products, /orders.
 */
module.exports = function requireAdminKey (req, res, next) {
  const expected = config.adminApiKey
  if (!expected) {
    return next(HttpError.notFound('Службові ендпоінти вимкнено (не задано ADMIN_API_KEY)'))
  }

  const provided = req.get('x-admin-key')
  if (!provided) {
    return next(HttpError.unauthorized('Відсутній службовий ключ X-Admin-Key'))
  }

  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(HttpError.forbidden('Невірний службовий ключ'))
  }
  next()
}
