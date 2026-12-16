'use strict'

const mongoose = require('mongoose')
const config = require('../config')
const messaging = require('../messaging')

module.exports = {
  /** GET / — стан сервісу (для перевірки з API Gateway та Postman) */
  health (req, res) {
    const database = mongoose.connection.readyState === 1 ? 'up' : 'down'
    const broker = messaging.isConnected() ? 'up' : 'down'

    res.status(database === 'up' ? 200 : 503).json({
      service: config.serviceName,
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      broker,
      uptime: Math.round(process.uptime())
    })
  }
}
