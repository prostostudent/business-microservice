'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

/**
 * Refresh-токени для отримання нового access JWT без повторного введення пароля.
 * У БД зберігається лише SHA-256 хеш токена; прострочені записи видаляє TTL-індекс.
 */
const refreshTokenSchema = new Schema({
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  userAgent: { type: String, default: '' }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  collection: 'refresh_tokens'
})

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = mongoose.model('RefreshToken', refreshTokenSchema)
