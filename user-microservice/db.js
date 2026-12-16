'use strict'

const mongoose = require('mongoose')

/**
 * Формує рядок підключення до MongoDB з параметрів конфігурації.
 * Користувач БД створюється скриптом docker/mongodb/entrypoint/mongo-init.js
 * у базі DB_NAME, тому authSource збігається з назвою бази.
 */
function buildMongoUri (config) {
  if (config.uri) return config.uri

  const credentials = config.user
    ? `${encodeURIComponent(config.user)}:${encodeURIComponent(config.password)}@`
    : ''

  return `mongodb://${credentials}${config.host}:${config.port}/${config.name}`
}

/**
 * Підключення до MongoDB з повторними спробами: контейнер бази даних
 * може стартувати пізніше за застосунок.
 */
async function connect (config, { retries = 30, delayMs = 2000 } = {}) {
  const uri = buildMongoUri(config)

  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
      console.log(`[db] connected to MongoDB ${config.host}:${config.port}/${config.name}`)
      return mongoose.connection
    } catch (error) {
      if (attempt >= retries) throw error
      console.warn(`[db] connection attempt ${attempt} failed: ${error.message}; retrying in ${delayMs} ms`)
      await new Promise(resolve => setTimeout(resolve, delayMs))
    }
  }
}

async function disconnect () {
  await mongoose.disconnect()
}

module.exports = { connect, disconnect, buildMongoUri }
