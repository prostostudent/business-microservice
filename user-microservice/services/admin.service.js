'use strict'

const mongoose = require('mongoose')
const Customer = require('../models/customer')
const RefreshToken = require('../models/refresh-token')
const OutboxEvent = require('../models/outbox-event')
const HttpError = require('../utils/http-error')

/** Поля події, що є особистими даними покупця */
const PERSONAL_FIELDS = ['email', 'firstName', 'lastName', 'phone', 'address']

function hasValue (value) {
  if (value && typeof value === 'object') return Object.values(value).some(hasValue)
  return value !== undefined && value !== null && value !== ''
}

/**
 * Що зберігається про покупця в БД Користувацького мікросервісу — «сирий» стан колекцій.
 * Службовий звіт для демонстрації повного видалення (hard delete) особистих даних.
 */
async function getStoredCustomerData (customerId) {
  if (!mongoose.isValidObjectId(customerId)) throw HttpError.badRequest('Некоректний id покупця')

  const [customer, refreshTokens, events] = await Promise.all([
    Customer.findById(customerId).lean(),
    RefreshToken.countDocuments({ customerId }),
    OutboxEvent.find({ 'payload.data.customerId': customerId }).sort({ createdAt: 1 }).lean()
  ])

  const outboxEvents = events.map(event => ({
    routingKey: event.routingKey,
    published: Boolean(event.publishedAt),
    personalData: PERSONAL_FIELDS.filter(field => hasValue(event.payload?.data?.[field]))
  }))

  return {
    service: 'user-service',
    customerId,
    customer: customer
      ? {
          email: customer.email,
          firstName: customer.firstName,
          lastName: customer.lastName,
          phone: customer.phone,
          address: customer.address,
          createdAt: customer.createdAt
        }
      : null,
    refreshTokens,
    outboxEvents,
    summary: {
      customerDocument: Boolean(customer),
      refreshTokens,
      eventsWithPersonalData: outboxEvents.filter(event => event.personalData.length).length
    }
  }
}

module.exports = { getStoredCustomerData, PERSONAL_FIELDS }
