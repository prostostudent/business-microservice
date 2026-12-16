'use strict'

const { validationResult } = require('express-validator')

/**
 * Завершує ланцюжок правил express-validator:
 * при помилках повертає 422 зі списком полів і повідомлень.
 */
module.exports = function validate (req, res, next) {
  const result = validationResult(req)
  if (result.isEmpty()) return next()

  res.status(422).json({
    status: 422,
    message: 'Помилка валідації даних',
    errors: result.array({ onlyFirstError: true }).map(error => ({
      field: error.path,
      message: error.msg
    }))
  })
}
