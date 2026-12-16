'use strict'

/** Жоден маршрут шлюзу не підійшов — 404 */
module.exports = function notFound (req, res) {
  res.status(404).json({
    status: 404,
    message: `Маршрут ${req.method} ${req.originalUrl} не знайдено`,
    requestId: req.id
  })
}
