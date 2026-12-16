'use strict'

const crypto = require('node:crypto')
const OutboxEvent = require('../models/outbox-event')

/**
 * Зберігає вихідні події в колекції outbox_events і пересилає їх у RabbitMQ.
 */
class Outbox {
  constructor (broker, { source, intervalMs = 2000, batchSize = 50 }) {
    this.broker = broker
    this.source = source
    this.intervalMs = intervalMs
    this.batchSize = batchSize
    this.timer = null
    this.flushing = false
    this.flushRequested = false
  }

  start () {
    this.timer = setInterval(() => this.flush(), this.intervalMs)
    this.timer.unref()
    this.broker.on('ready', () => this.flushSoon())
  }

  stop () {
    clearInterval(this.timer)
  }

  /**
   * Створює подію у форматі, спільному для всіх сервісів:
   * { id, type, source, occurredAt, data }
   */
  async add (type, data) {
    const event = {
      id: crypto.randomUUID(),
      type,
      source: this.source,
      occurredAt: new Date().toISOString(),
      data
    }
    await OutboxEvent.create({ eventId: event.id, routingKey: type, payload: event })
    this.flushSoon()
    return event
  }

  flushSoon () {
    setImmediate(() => this.flush())
  }

  async flush () {
    if (this.flushing) {
      this.flushRequested = true
      return
    }
    if (!this.broker.connected) return

    this.flushing = true
    try {
      do {
        this.flushRequested = false
        const pending = await OutboxEvent.find({ publishedAt: null })
          .sort({ createdAt: 1 })
          .limit(this.batchSize)
          .lean()
        if (pending.length === 0) break

        await this.broker.publishBatch(pending.map(item => ({ routingKey: item.routingKey, event: item.payload })))
        await OutboxEvent.updateMany(
          { _id: { $in: pending.map(item => item._id) } },
          { $set: { publishedAt: new Date() } }
        )
        for (const item of pending) {
          console.log(`[outbox] published ${item.routingKey} ${item.eventId}`)
        }
        if (pending.length === this.batchSize) this.flushRequested = true
      } while (this.flushRequested)
    } catch (error) {
      console.warn(`[outbox] publishing postponed: ${error.message}`)
    } finally {
      this.flushing = false
    }
  }
}

module.exports = Outbox
