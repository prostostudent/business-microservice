'use strict'

const config = require('./config')
const app = require('./app')

const server = app.listen(config.port, config.host, () => {
  console.log(`[${config.serviceName}] listening on http://${config.host}:${config.port}/api`)
  console.log(`[${config.serviceName}] user-service  -> ${config.services.user.url}`)
  console.log(`[${config.serviceName}] order-service -> ${config.services.business.url}`)
})

const shutdown = signal => {
  console.log(`[${config.serviceName}] ${signal} received, shutting down`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 5000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
