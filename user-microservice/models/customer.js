'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

const addressSchema = new Schema({
  city: { type: String, trim: true, maxlength: 100, default: '' },
  street: { type: String, trim: true, maxlength: 200, default: '' },
  postalCode: { type: String, trim: true, maxlength: 10, default: '' }
}, { _id: false })

/**
 * Покупець онлайн-магазину. Логін — email.
 * stats оновлюються асинхронно за подіями Бізнес мікросервісу (order.created / order.cancelled).
 */
const customerSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  firstName: { type: String, required: true, trim: true, maxlength: 64 },
  lastName: { type: String, required: true, trim: true, maxlength: 64 },
  phone: { type: String, trim: true, maxlength: 20, default: '' },
  address: { type: addressSchema, default: () => ({}) },
  stats: {
    ordersCount: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastOrderAt: { type: Date, default: null }
  },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true, collection: 'customers' })

customerSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`.trim()
})

/** Дані покупця для API-відповідей (без хешу пароля та службових полів) */
customerSchema.methods.toProfile = function () {
  return {
    id: this.id,
    email: this.email,
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: this.fullName,
    phone: this.phone,
    address: {
      city: this.address?.city || '',
      street: this.address?.street || '',
      postalCode: this.address?.postalCode || ''
    },
    stats: {
      ordersCount: Math.max(0, this.stats?.ordersCount || 0),
      totalSpent: Math.max(0, Math.round((this.stats?.totalSpent || 0) * 100) / 100),
      lastOrderAt: this.stats?.lastOrderAt || null
    },
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  }
}

/** Дані, які отримує Бізнес мікросервіс у подіях customer.* */
customerSchema.methods.toEventData = function () {
  return {
    customerId: this.id,
    email: this.email,
    firstName: this.firstName,
    lastName: this.lastName,
    phone: this.phone,
    address: {
      city: this.address?.city || '',
      street: this.address?.street || '',
      postalCode: this.address?.postalCode || ''
    }
  }
}

module.exports = mongoose.model('Customer', customerSchema)
