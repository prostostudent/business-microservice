'use strict'

const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const config = require('../config')
const RefreshToken = require('../models/refresh-token')
const HttpError = require('../utils/http-error')

const { jwt: jwtConfig } = config
const ALGORITHM = 'HS256'

function hashToken (token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

/**
 * Access JWT. Бізнес мікросервіс перевіряє його тим самим секретом (JWT_SECRET_KEY),
 * а ідентифікатор покупця бере з поля sub.
 */
function signAccessToken (customer) {
  const token = jwt.sign(
    { email: customer.email, name: customer.fullName, typ: 'access' },
    jwtConfig.secret,
    {
      algorithm: ALGORITHM,
      subject: String(customer.id),
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
      expiresIn: jwtConfig.accessExpiresIn
    }
  )
  const { exp, iat } = jwt.decode(token)
  return { token, expiresIn: exp - iat }
}

function verifyAccessToken (token) {
  const payload = jwt.verify(token, jwtConfig.secret, {
    algorithms: [ALGORITHM],
    issuer: jwtConfig.issuer,
    audience: jwtConfig.audience
  })
  if (payload.typ !== 'access') throw new jwt.JsonWebTokenError('invalid token type')
  return payload
}

async function issueRefreshToken (customerId, userAgent = '') {
  const token = crypto.randomBytes(48).toString('base64url')
  await RefreshToken.create({
    customerId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + jwtConfig.refreshExpiresInDays * 24 * 3600 * 1000),
    userAgent: String(userAgent).slice(0, 256)
  })
  return token
}

/**
 * Ротація: старий refresh-токен видаляється (одноразовий), повертається id покупця.
 */
async function consumeRefreshToken (token) {
  const record = await RefreshToken.findOneAndDelete({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() }
  })
  if (!record) throw HttpError.unauthorized('Refresh-токен недійсний або прострочений')
  return record.customerId
}

async function revokeRefreshToken (token) {
  await RefreshToken.deleteOne({ tokenHash: hashToken(token) })
}

async function revokeAllRefreshTokens (customerId) {
  await RefreshToken.deleteMany({ customerId })
}

/** Пара токенів, яку отримує клієнт після входу або оновлення */
async function createSession (customer, userAgent) {
  const access = signAccessToken(customer)
  const refreshToken = await issueRefreshToken(customer.id, userAgent)
  return {
    tokenType: 'Bearer',
    accessToken: access.token,
    expiresIn: access.expiresIn,
    refreshToken
  }
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  consumeRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  createSession
}
