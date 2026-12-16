'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

/**
 * Локальна копія контактних даних покупця, яку Бізнес мікросервіс підтримує
 * за подіями customer.* з RabbitMQ (патерн "database per service": БД Користувацького
 * сервісу недоступна напряму). Використовується для заповнення замовлень.
 *
 * Після customer.deleted особисті дані стираються, лишається "надгробок"
 * (isDeleted = true), за яким відхиляються запити зі ще чинним JWT видаленого покупця.
 */
const customerSnapshotSchema = new Schema({
  customerId: { type: String, required: true, unique: true },
  email: { type: String, default: '' },
  firstName: { type: String, default: '' },
  lastName: { type: String, default: '' },
  phone: { type: String, default: '' },
  address: {
    city: { type: String, default: '' },
    street: { type: String, default: '' },
    postalCode: { type: String, default: '' }
  },
  lastLoginAt: { type: Date, default: null },
  // Час події, з якої взято дані: старіші події не перезаписують новіші
  syncedAt: { type: Date, default: null },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null }
}, { timestamps: true, collection: 'customer_snapshots' })

customerSnapshotSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`.trim()
})

module.exports = mongoose.model('CustomerSnapshot', customerSnapshotSchema)
