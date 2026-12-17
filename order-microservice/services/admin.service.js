'use strict'

const Order = require('../models/order')
const CustomerSnapshot = require('../models/customer-snapshot')

/**
 * Що зберігається про покупця в БД Бізнес мікросервісу — «сирий» стан колекцій.
 * Службовий звіт для демонстрації soft delete: замовлення видаленого покупця
 * лишаються в базі з позначкою isDeleted, але звичайні запити (API) їх не бачать.
 */
async function getStoredCustomerData (customerId) {
  const [orders, visibleThroughApi, snapshot] = await Promise.all([
    // withDeleted — разом із позначеними як видалені (плагін soft delete їх інакше приховує)
    Order.find({ customerId }).setOptions({ withDeleted: true }).sort({ createdAt: 1 }),
    // Так само, як рахує звичайний API: soft-deleted замовлення автоматично відфільтровано
    Order.countDocuments({ customerId }),
    CustomerSnapshot.findOne({ customerId }).lean()
  ])

  return {
    service: 'order-service',
    customerId,
    customerSnapshot: snapshot
      ? {
          isDeleted: snapshot.isDeleted,
          deletedAt: snapshot.deletedAt,
          email: snapshot.email,
          firstName: snapshot.firstName,
          lastName: snapshot.lastName,
          phone: snapshot.phone,
          address: snapshot.address
        }
      : null,
    orders: orders.map(order => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      isDeleted: order.isDeleted,
      deletedAt: order.deletedAt,
      lastStatusComment: order.statusHistory.at(-1)?.comment ?? '',
      totalAmount: order.totalAmount,
      createdAt: order.createdAt
    })),
    summary: {
      ordersInDatabase: orders.length,
      softDeleted: orders.filter(order => order.isDeleted).length,
      visibleThroughApi
    }
  }
}

module.exports = { getStoredCustomerData }
