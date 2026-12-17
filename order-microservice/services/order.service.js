'use strict'

const mongoose = require('mongoose')
const config = require('../config')
const Order = require('../models/order')
const Product = require('../models/product')
const customerService = require('./customer.service')
const deliveryService = require('./delivery.service')
const restockService = require('./restock.service')
const messaging = require('../messaging')
const EVENTS = require('../messaging/events')
const HttpError = require('../utils/http-error')
const { roundMoney, generateOrderNumber, paginate, formatDuration } = require('../utils/helpers')

const MAX_DISTINCT_ITEMS = 50

/** Об'єднує позиції з однаковим товаром: [{productId, quantity}] -> Map(productId -> quantity) */
function mergeItems (items) {
  const merged = new Map()
  for (const { productId, quantity } of items) {
    merged.set(productId, (merged.get(productId) || 0) + quantity)
  }
  if (merged.size > MAX_DISTINCT_ITEMS) {
    throw HttpError.badRequest(`Замовлення може містити не більше ${MAX_DISTINCT_ITEMS} різних товарів`)
  }
  return merged
}

/** Повертає зарезервовану кількість товарів на склад */
async function releaseStock (reservations) {
  await Promise.all(reservations.map(({ productId, quantity }) =>
    Product.updateOne({ _id: productId }, { $inc: { stock: quantity } })
  ))
}

/**
 * Атомарно резервує товари: зменшує залишок лише якщо його вистачає.
 * Якщо якогось товару бракує — уже зарезервоване повертається (компенсація).
 */
async function reserveStock (products, quantities) {
  const reservations = []
  try {
    for (const product of products) {
      const quantity = quantities.get(product.id)
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { returnDocument: 'after' }
      )
      if (!updated) {
        const current = await Product.findById(product._id).select('stock')
        throw HttpError.conflict(
          `Недостатньо товару "${product.name}" на складі: доступно ${current?.stock ?? 0}, потрібно ${quantity}`
        )
      }
      reservations.push({ productId: product._id, quantity, stockLeft: updated.stock })
    }
    // Товар закінчився — одразу плануємо поставку (імітація постачальника)
    const emptied = reservations.filter(r => r.stockLeft === 0).map(r => r.productId)
    if (emptied.length && config.restock.simulation) {
      await restockService.scheduleEmpty(emptied).catch(error => console.warn(`[restock] schedule failed: ${error.message}`))
    }
    return reservations.map(({ productId, quantity }) => ({ productId, quantity }))
  } catch (error) {
    await releaseStock(reservations)
    throw error
  }
}

/** Адреса доставки: з запиту або з профілю покупця */
function resolveShippingAddress (requested, snapshot) {
  const address = {
    city: requested?.city || snapshot?.address?.city || '',
    street: requested?.street || snapshot?.address?.street || '',
    postalCode: requested?.postalCode || snapshot?.address?.postalCode || ''
  }
  if (!address.city || !address.street) {
    throw new HttpError(422, 'Вкажіть адресу доставки (місто та вулицю)', [
      { field: 'shippingAddress', message: 'Адресу доставки не вказано ні в замовленні, ні в профілі покупця' }
    ])
  }
  return address
}

/**
 * Оформлення замовлення товару(-ів).
 * Ціни беруться з каталогу (не від клієнта), залишки резервуються атомарно.
 */
async function createOrder (auth, { items, shippingAddress, contactPhone, comment }) {
  const quantities = mergeItems(items)
  const productIds = [...quantities.keys()]

  const invalidIds = productIds.filter(id => !mongoose.isValidObjectId(id))
  const products = invalidIds.length
    ? []
    : await Product.find({ _id: { $in: productIds }, isActive: true })
  if (invalidIds.length || products.length !== productIds.length) {
    const found = new Set(products.map(product => product.id))
    const missing = productIds.filter(id => !found.has(id))
    throw new HttpError(404, 'Деякі товари не знайдено', missing.map(id => ({ field: 'items', message: `Товар ${id} не знайдено` })))
  }

  const snapshot = await customerService.findActive(auth.customerId)
  const address = resolveShippingAddress(shippingAddress, snapshot)

  const reservations = await reserveStock(products, quantities)

  const orderItems = products.map(product => {
    const quantity = quantities.get(product.id)
    return {
      productId: product._id,
      sku: product.sku,
      name: product.name,
      price: product.price,
      quantity,
      subtotal: roundMoney(product.price * quantity)
    }
  })
  const totalAmount = roundMoney(orderItems.reduce((sum, item) => sum + item.subtotal, 0))
  const now = new Date()
  // Імітація доставки: випадковий час доставки та розклад етапів
  const delivery = config.delivery.simulation ? deliveryService.planDelivery(now) : undefined
  const createdComment = delivery
    ? `Замовлення оформлено, орієнтовна доставка ≈ ${formatDuration(delivery.durationSec)}`
    : 'Замовлення оформлено'

  let order
  try {
    order = await Order.create({
      orderNumber: generateOrderNumber(now),
      customerId: auth.customerId,
      customer: {
        fullName: snapshot?.fullName || auth.name || '',
        email: snapshot?.email || auth.email || '',
        phone: contactPhone || snapshot?.phone || ''
      },
      shippingAddress: address,
      items: orderItems,
      totalAmount,
      currency: 'UAH',
      status: 'new',
      statusHistory: [{ status: 'new', changedAt: now, comment: createdComment }],
      comment: comment || '',
      delivery
    })
  } catch (error) {
    await releaseStock(reservations)
    throw error
  }

  await messaging.publishEvent(EVENTS.ORDER_CREATED, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    totalAmount: order.totalAmount,
    currency: order.currency,
    itemsCount: orderItems.reduce((sum, item) => sum + item.quantity, 0),
    createdAt: order.createdAt
  })

  return order
}

/** Перегляд замовлень в особистому кабінеті (видалені — soft delete — не показуються) */
async function listOrders (auth, { status, page = 1, limit = 10 }) {
  const filter = { customerId: auth.customerId }
  if (status) filter.status = status

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter)
  ])
  return { items: orders.map(order => order.toDto()), ...paginate(page, limit, total) }
}

async function getOrder (auth, orderId) {
  if (!mongoose.isValidObjectId(orderId)) throw HttpError.notFound('Замовлення не знайдено')
  const order = await Order.findOne({ _id: orderId, customerId: auth.customerId })
  if (!order) throw HttpError.notFound('Замовлення не знайдено')
  return order
}

/** Скасування нового (ще не обробленого) замовлення; товари повертаються на склад */
async function cancelOrder (auth, orderId) {
  const existing = await getOrder(auth, orderId)
  const now = new Date()

  const order = await Order.findOneAndUpdate(
    { _id: existing._id, customerId: auth.customerId, status: 'new' },
    {
      $set: { status: 'cancelled', cancelledAt: now, ...deliveryService.STOP_DELIVERY },
      $push: { statusHistory: { status: 'cancelled', changedAt: now, comment: 'Скасовано покупцем' } }
    },
    { returnDocument: 'after' }
  )
  if (!order) throw HttpError.conflict('Скасувати можна лише нове замовлення (поки його не почали комплектувати)')

  await releaseStock(order.items.map(item => ({ productId: item.productId, quantity: item.quantity })))

  await messaging.publishEvent(EVENTS.ORDER_CANCELLED, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    totalAmount: order.totalAmount,
    cancelledAt: now
  })

  return order
}

const CUSTOMER_DELETED_COMMENT = 'Покупець видалив обліковий запис'

/**
 * Скасовує ще не доставлене замовлення видаленого покупця й повертає товари на склад.
 * Умова на будь-який «активний» статус атомарна щодо імітації доставки: якщо замовлення
 * встигло стати доставленим, воно лишається доставленим (товар продано).
 */
async function cancelForDeletedCustomer (orderId) {
  const now = new Date()
  const cancelled = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: Order.ACTIVE_STATUSES } },
    {
      $set: { status: 'cancelled', cancelledAt: now, ...deliveryService.STOP_DELIVERY },
      $push: { statusHistory: { status: 'cancelled', changedAt: now, comment: CUSTOMER_DELETED_COMMENT } }
    },
    { returnDocument: 'after' }
  ).setOptions({ withDeleted: true })
  if (!cancelled) return false

  await releaseStock(cancelled.items.map(item => ({ productId: item.productId, quantity: item.quantity })))
  return true
}

/**
 * Обробка customer.deleted: замовлення покупця НЕ видаляються фізично (soft delete).
 * Ще не доставлені замовлення (нові, у комплектуванні, у дорозі) спершу скасовуються
 * з поверненням товарів на склад; доставлені лишаються доставленими.
 */
async function softDeleteCustomerOrders (customerId) {
  const active = await Order.find({ customerId, status: { $in: Order.ACTIVE_STATUSES } }).select('_id')
  for (const order of active) {
    await cancelForDeletedCustomer(order._id)
  }
  return Order.softDeleteMany({ customerId })
}

/**
 * Під час старту: скасовує не доставлені замовлення вже видалених покупців,
 * що лишились активними (наприклад, після збою або зі старішої версії сервісу).
 */
async function cancelActiveOrdersOfDeletedCustomers () {
  const stuck = await Order.find({ isDeleted: true, status: { $in: Order.ACTIVE_STATUSES } }).select('_id orderNumber')
  let count = 0
  for (const order of stuck) {
    if (await cancelForDeletedCustomer(order._id)) {
      count++
      console.log(`[orders] ${order.orderNumber}: cancelled (customer deleted), stock returned`)
    }
  }
  return count
}

module.exports = {
  createOrder,
  listOrders,
  getOrder,
  cancelOrder,
  softDeleteCustomerOrders,
  cancelActiveOrdersOfDeletedCustomers
}
