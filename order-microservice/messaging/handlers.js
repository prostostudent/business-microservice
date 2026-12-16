'use strict'

const EVENTS = require('./events')
const messaging = require('./index')
const customerService = require('../services/customer.service')
const orderService = require('../services/order.service')

/**
 * Обробники повідомлень від Користувацького мікросервісу (черга order-service.events).
 */
module.exports = {
  // Копія контактних даних покупця для оформлення замовлень
  [EVENTS.CUSTOMER_REGISTERED]: (data, event) => customerService.upsertFromEvent(data, event),
  [EVENTS.CUSTOMER_UPDATED]: (data, event) => customerService.upsertFromEvent(data, event),
  [EVENTS.CUSTOMER_LOGGED_IN]: data => customerService.markLoggedIn(data),

  // Видалення особистих даних покупця: soft delete його замовлень
  [EVENTS.CUSTOMER_DELETED]: async data => {
    await customerService.markDeleted(data)
    const count = await orderService.softDeleteCustomerOrders(data.customerId)
    console.log(`[amq] customer ${data.customerId} deleted: ${count} order(s) soft-deleted`)

    await messaging.publishEvent(EVENTS.ORDERS_SOFT_DELETED, {
      customerId: data.customerId,
      count,
      deletedAt: new Date().toISOString()
    })
  }
}
