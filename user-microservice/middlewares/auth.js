'use strict'

const { verifyAccessToken } = require('../services/token.service')
const HttpError = require('../utils/http-error')

/**
 * Перевіряє заголовок "Authorization: Bearer <JWT>".
 * Дані покупця з токена доступні в обробниках як req.auth.
 */
module.exports = function authenticate (req, res, next) {
  const header = req.get('authorization') || ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return next(HttpError.unauthorized('Відсутній токен авторизації'))
  }

  try {
    const payload = verifyAccessToken(token)
    req.auth = { customerId: payload.sub, email: payload.email, name: payload.name }
    next()
  } catch (error) {
    const message = error.name === 'TokenExpiredError' ? 'Термін дії токена минув' : 'Недійсний токен'
    next(HttpError.unauthorized(message))
  }
}
