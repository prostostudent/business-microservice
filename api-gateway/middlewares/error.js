'use strict'

const config = require('../config')

/** Єдиний формат помилок API: { status, message } */
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler (err, req, res, next) {
  let status = err.status || err.statusCode || 500
  let message = err.message || 'Внутрішня помилка сервера'

  if (err.type === 'entity.too.large') {
    status = 413
    message = 'Завеликий запит'
  }

  if (status >= 500 && err.name !== 'UpstreamError') {
    console.error(err)
    if (config.production) message = 'Внутрішня помилка сервера'
  }

  res.status(status).json({ status, message, requestId: req.id })
}
