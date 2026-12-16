'use strict'

const jwt = require('jsonwebtoken')
const config = require('../config')
const customerService = require('../services/customer.service')
const HttpError = require('../utils/http-error')

/**
 * Перевіряє JWT, виданий Користувацьким мікросервісом (спільний секрет JWT_SECRET_KEY).
 * Додатково відхиляє токени покупців, обліковий запис яких уже видалено
 * (стан відомий з події customer.deleted).
 */
module.exports = async function authenticate (req, res, next) {
  const header = req.get('authorization') || ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return next(HttpError.unauthorized('Відсутній токен авторизації'))
  }

  let payload
  try {
    payload = jwt.verify(token, config.jwt.secret, {
      algorithms: ['HS256'],
      issuer: config.jwt.issuer,
      audience: config.jwt.audience
    })
    if (payload.typ !== 'access' || !payload.sub) throw new jwt.JsonWebTokenError('invalid token type')
  } catch (error) {
    const message = error.name === 'TokenExpiredError' ? 'Термін дії токена минув' : 'Недійсний токен'
    return next(HttpError.unauthorized(message))
  }

  if (await customerService.isDeleted(payload.sub)) {
    return next(HttpError.unauthorized('Обліковий запис покупця видалено'))
  }

  req.auth = { customerId: payload.sub, email: payload.email, name: payload.name }
  next()
}
