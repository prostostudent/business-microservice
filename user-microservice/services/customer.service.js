'use strict'

const bcrypt = require('bcryptjs')
const Customer = require('../models/customer')
const RefreshToken = require('../models/refresh-token')
const OutboxEvent = require('../models/outbox-event')
const tokenService = require('./token.service')
const { hashPassword } = require('./auth.service')
const messaging = require('../messaging')
const EVENTS = require('../messaging/events')
const HttpError = require('../utils/http-error')

async function getById (customerId) {
  const customer = await Customer.findById(customerId)
  if (!customer) throw HttpError.notFound('Покупця не знайдено')
  return customer
}

/**
 * Зміна особистих даних покупця (ім'я, прізвище, телефон, адреса доставки, email).
 */
async function updateProfile (customerId, data) {
  const customer = await getById(customerId)

  if (data.email && data.email !== customer.email) {
    const taken = await Customer.exists({ email: data.email, _id: { $ne: customer._id } })
    if (taken) throw HttpError.conflict('Покупець з таким email вже зареєстрований')
    customer.email = data.email
  }

  for (const field of ['firstName', 'lastName', 'phone']) {
    if (data[field] !== undefined) customer[field] = data[field]
  }
  if (data.address) {
    customer.address = {
      city: data.address.city ?? customer.address?.city ?? '',
      street: data.address.street ?? customer.address?.street ?? '',
      postalCode: data.address.postalCode ?? customer.address?.postalCode ?? ''
    }
  }

  await customer.save()

  await messaging.publishEvent(EVENTS.CUSTOMER_UPDATED, {
    ...customer.toEventData(),
    updatedAt: customer.updatedAt
  })

  return customer
}

/** Зміна пароля; усі refresh-токени (сесії на інших пристроях) анулюються */
async function changePassword (customerId, { currentPassword, newPassword }) {
  const customer = await Customer.findById(customerId).select('+passwordHash')
  if (!customer) throw HttpError.notFound('Покупця не знайдено')

  const isValid = await bcrypt.compare(currentPassword, customer.passwordHash)
  if (!isValid) throw HttpError.badRequest('Поточний пароль введено невірно')

  customer.passwordHash = await hashPassword(newPassword)
  await customer.save()
  await tokenService.revokeAllRefreshTokens(customer._id)
}

/**
 * Видалення особистих даних покупця.
 * У Користувацькому мікросервісі дані видаляються ПОВНІСТЮ (hard delete):
 * документ покупця та всі його refresh-токени.
 * Подія customer.deleted повідомляє Бізнес мікросервіс, який виконує
 * soft delete замовлень цього покупця.
 */
async function deleteAccount (customerId) {
  const customer = await getById(customerId)

  await RefreshToken.deleteMany({ customerId: customer._id })
  await Customer.deleteOne({ _id: customer._id })

  // Особисті дані є й у подіях outbox (customer.registered, customer.updated…): уже надіслані
  // видаляємо, а в ще не надісланих лишаємо тільки id покупця
  await OutboxEvent.deleteMany({ 'payload.data.customerId': customer.id, publishedAt: { $ne: null } })
  await OutboxEvent.updateMany(
    { 'payload.data.customerId': customer.id, publishedAt: null },
    { $set: { 'payload.data': { customerId: customer.id } } }
  )

  await messaging.publishEvent(EVENTS.CUSTOMER_DELETED, {
    customerId: customer.id,
    deletedAt: new Date().toISOString()
  })
}

/**
 * Обробники подій від Бізнес мікросервісу: статистика покупок у профілі покупця.
 */
async function applyOrderCreated ({ customerId, totalAmount, createdAt }) {
  await Customer.updateOne(
    { _id: customerId },
    {
      $inc: { 'stats.ordersCount': 1, 'stats.totalSpent': Number(totalAmount) || 0 },
      $max: { 'stats.lastOrderAt': new Date(createdAt || Date.now()) }
    }
  )
}

async function applyOrderCancelled ({ customerId, totalAmount }) {
  await Customer.updateOne(
    { _id: customerId },
    { $inc: { 'stats.ordersCount': -1, 'stats.totalSpent': -(Number(totalAmount) || 0) } }
  )
}

module.exports = {
  getById,
  updateProfile,
  changePassword,
  deleteAccount,
  applyOrderCreated,
  applyOrderCancelled
}
