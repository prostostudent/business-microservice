'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

/**
 * Transactional outbox: подія спершу зберігається в БД сервісу,
 * а фоновий процес (messaging/outbox.js) надсилає її в RabbitMQ.
 * Так подія не губиться, якщо брокер тимчасово недоступний або сервіс перезапустився.
 */
const outboxEventSchema = new Schema({
  eventId: { type: String, required: true, unique: true },
  routingKey: { type: String, required: true },
  payload: { type: Schema.Types.Mixed, required: true },
  publishedAt: { type: Date, default: null }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  collection: 'outbox_events'
})

outboxEventSchema.index({ publishedAt: 1, createdAt: 1 })
// Надіслані події автоматично видаляються через 7 днів
outboxEventSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 })

module.exports = mongoose.model('OutboxEvent', outboxEventSchema)
