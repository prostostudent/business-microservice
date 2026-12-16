'use strict'

const mongoose = require('mongoose')
const config = require('../config')

/**
 * Єдиний формат помилок API: { status, message, errors? }
 */
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler (err, req, res, next) {
  let status = err.status || err.statusCode || 500
  let message = err.message || 'Внутрішня помилка сервера'
  let errors = err.details

  if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Тіло запиту містить некоректний JSON'
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 422
    message = 'Помилка валідації даних'
    errors = Object.values(err.errors).map(e => ({ field: e.path, message: e.message }))
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400
    message = `Некоректне значення поля "${err.path}"`
  } else if (err.code === 11000) {
    status = 409
    message = 'Такий запис вже існує'
  }

  if (status >= 500) {
    console.error(err)
    if (config.production) message = 'Внутрішня помилка сервера'
  }

  res.status(status).json({ status, message, ...(errors ? { errors } : {}) })
}
