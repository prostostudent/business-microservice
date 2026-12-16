'use strict'

const HttpError = require('../utils/http-error')

/** Жоден маршрут не підійшов — 404 */
module.exports = function notFound (req, res, next) {
  next(HttpError.notFound(`Маршрут ${req.method} ${req.originalUrl} не знайдено`))
}
