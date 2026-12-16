'use strict'

const crypto = require('node:crypto')

/**
 * Кожен запит отримує ідентифікатор X-Request-Id (або використовується переданий клієнтом).
 * Він пересилається мікросервісам і повертається у відповіді — за ним зручно шукати запит у логах.
 */
module.exports = function requestId (req, res, next) {
  const incoming = req.get('x-request-id')
  req.id = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID()
  res.set('X-Request-Id', req.id)
  next()
}
