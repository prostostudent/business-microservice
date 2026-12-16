'use strict'

const EVENTS = require('./events')
const customerService = require('../services/customer.service')

/**
 * Обробники повідомлень від Бізнес мікросервісу (черга user-service.events).
 */
module.exports = {
  // Нове замовлення — оновлюємо статистику покупок у профілі
  [EVENTS.ORDER_CREATED]: data => customerService.applyOrderCreated(data),

  // Скасоване замовлення не враховується в статистиці
  [EVENTS.ORDER_CANCELLED]: data => customerService.applyOrderCancelled(data),

  // Підтвердження, що замовлення видаленого покупця позначено як видалені
  [EVENTS.ORDERS_SOFT_DELETED]: async data => {
    console.log(`[amq] orders of customer ${data.customerId} soft-deleted: ${data.count}`)
  }
}
