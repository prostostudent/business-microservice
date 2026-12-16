'use strict'

const config = require('../config')
const MessageBroker = require('./broker')
const Outbox = require('./outbox')
const ProcessedEvent = require('../models/processed-event')

const broker = new MessageBroker(config.amq, config.serviceName)
const outbox = new Outbox(broker, { source: config.serviceName })

/**
 * Обгортає обробники подій: вибирає обробник за типом події та
 * гарантує, що кожна подія (за її id) буде успішно оброблена лише один раз.
 */
function createDispatcher (handlers) {
  return async (event, { routingKey }) => {
    const type = event.type || routingKey
    const handler = handlers[type]
    if (!handler) {
      console.log(`[amq] no handler for "${type}", skipped`)
      return
    }
    if (!event.id) throw new Error(`event "${type}" has no id`)

    try {
      await ProcessedEvent.create({ eventId: event.id, type })
    } catch (error) {
      if (error.code === 11000) {
        console.log(`[amq] duplicate event ${type} ${event.id} skipped`)
        return
      }
      throw error
    }

    try {
      await handler(event.data || {}, event)
      console.log(`[amq] processed ${type} ${event.id}`)
    } catch (error) {
      await ProcessedEvent.deleteOne({ eventId: event.id }).catch(() => {})
      throw error
    }
  }
}

module.exports = {
  /**
   * @param {Record<string, (data: object, event: object) => Promise<void>>} handlers
   */
  async start (handlers) {
    await broker.start({
      queue: config.amq.queue,
      bindings: config.amq.bindings,
      onMessage: createDispatcher(handlers)
    })
    outbox.start()
  },

  /** Додає подію до outbox; у RabbitMQ вона буде надіслана асинхронно */
  publishEvent (type, data) {
    return outbox.add(type, data)
  },

  isConnected () {
    return broker.connected
  },

  async stop () {
    outbox.stop()
    await broker.close()
  }
}
