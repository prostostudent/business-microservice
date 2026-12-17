'use strict'

const config = require('./config')
const db = require('./db')
const messaging = require('./messaging')
const eventHandlers = require('./messaging/handlers')
const deliveryService = require('./services/delivery.service')
const restockService = require('./services/restock.service')
const orderService = require('./services/order.service')
const { seedProductsIfEmpty, ensureInitialStock } = require('./seed')
const app = require('./app')

async function main () {
  if (!config.jwt.secret) {
    throw new Error('JWT_SECRET_KEY is not set')
  }

  await db.connect(config.db)
  if (config.seedProducts) await seedProductsIfEmpty()
  await ensureInitialStock()
  await orderService.cancelActiveOrdersOfDeletedCustomers()
  await messaging.start(eventHandlers)
  if (config.delivery.simulation) deliveryService.start()
  if (config.restock.simulation) restockService.start()

  const server = app.listen(config.port, config.host, () => {
    console.log(`[${config.serviceName}] listening on http://${config.host}:${config.port}`)
  })

  const shutdown = async signal => {
    console.log(`[${config.serviceName}] ${signal} received, shutting down`)
    deliveryService.stop()
    restockService.stop()
    server.close()
    await messaging.stop()
    await db.disconnect()
    process.exit(0)
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

main().catch(error => {
  console.error(`[${config.serviceName}] failed to start:`, error)
  process.exit(1)
})
