'use strict'

/**
 * Типи подій (вони ж routing key у exchange shop.events).
 * Список має збігатися в Користувацькому та Бізнес мікросервісах.
 */
module.exports = Object.freeze({
  // Публікує Користувацький мікросервіс
  CUSTOMER_REGISTERED: 'customer.registered',
  CUSTOMER_UPDATED: 'customer.updated',
  CUSTOMER_LOGGED_IN: 'customer.logged_in',
  CUSTOMER_DELETED: 'customer.deleted',

  // Публікує Бізнес мікросервіс (Замовлення товару)
  ORDER_CREATED: 'order.created',
  ORDER_CANCELLED: 'order.cancelled',
  ORDERS_SOFT_DELETED: 'orders.soft_deleted'
})
