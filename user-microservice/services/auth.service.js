'use strict'

const bcrypt = require('bcryptjs')
const Customer = require('../models/customer')
const tokenService = require('./token.service')
const messaging = require('../messaging')
const EVENTS = require('../messaging/events')
const HttpError = require('../utils/http-error')

const SALT_ROUNDS = 10

async function hashPassword (password) {
  return bcrypt.hash(password, SALT_ROUNDS)
}

/**
 * Реєстрація покупця.
 * Після створення публікується подія customer.registered — Бізнес мікросервіс
 * зберігає копію контактних даних для оформлення замовлень.
 */
async function register (data) {
  const exists = await Customer.exists({ email: data.email })
  if (exists) throw HttpError.conflict('Покупець з таким email вже зареєстрований')

  const customer = await Customer.create({
    email: data.email,
    passwordHash: await hashPassword(data.password),
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone || '',
    address: data.address || {}
  })

  await messaging.publishEvent(EVENTS.CUSTOMER_REGISTERED, {
    ...customer.toEventData(),
    registeredAt: customer.createdAt
  })

  return customer
}

/**
 * Вхід у кабінет за логіном (email) і паролем.
 * Повертає access JWT, refresh-токен і профіль покупця.
 */
async function login ({ email, password }, userAgent) {
  const customer = await Customer.findOne({ email }).select('+passwordHash')
  const isValid = customer && await bcrypt.compare(password, customer.passwordHash)
  if (!isValid) throw HttpError.unauthorized('Невірний email або пароль')

  customer.lastLoginAt = new Date()
  await customer.save()

  const session = await tokenService.createSession(customer, userAgent)

  await messaging.publishEvent(EVENTS.CUSTOMER_LOGGED_IN, {
    customerId: customer.id,
    email: customer.email,
    loggedInAt: customer.lastLoginAt
  })

  return { ...session, customer: customer.toProfile() }
}

/** Видає новий access JWT в обмін на refresh-токен (з ротацією refresh-токена) */
async function refresh (refreshToken, userAgent) {
  const customerId = await tokenService.consumeRefreshToken(refreshToken)
  const customer = await Customer.findById(customerId)
  if (!customer) throw HttpError.unauthorized('Покупця не знайдено')

  return tokenService.createSession(customer, userAgent)
}

async function logout (refreshToken) {
  await tokenService.revokeRefreshToken(refreshToken)
}

module.exports = { register, login, refresh, logout, hashPassword }
