'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

/**
 * Ідентифікатори вже оброблених вхідних подій.
 * RabbitMQ гарантує доставку "щонайменше один раз", тому та сама подія
 * може прийти повторно — унікальний eventId не дає обробити її двічі.
 */
const processedEventSchema = new Schema({
  eventId: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  processedAt: { type: Date, default: Date.now }
}, { collection: 'processed_events', versionKey: false })

processedEventSchema.index({ processedAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 })

module.exports = mongoose.model('ProcessedEvent', processedEventSchema)
