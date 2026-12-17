'use strict'

const crypto = require('node:crypto')
const config = require('../config')
const Order = require('../models/order')
const { formatDuration } = require('../utils/helpers')

/**
 * Імітація доставки замовлень.
 *
 * Під час оформлення замовлення отримує випадковий час доставки в межах
 * [DELIVERY_MIN_SEC, DELIVERY_MAX_SEC] (типово 30 с – 2 хв) і розклад етапів:
 *   1/3 часу → processing (комплектується), 2/3 → shipped (у дорозі), кінець → delivered.
 * Розклад зберігається в MongoDB, тому переживає перезапуск сервісу.
 * Фоновий процес кожні DELIVERY_TICK_MS мс знаходить замовлення, яким настав час
 * змінити статус, і атомарно переводить їх на наступний етап (умовою на поточний статус,
 * тож одночасне скасування покупцем не конфліктує з доставкою).
 */
const STEPS = [
  { status: 'processing', share: 1 / 3, comment: 'Замовлення комплектується на складі' },
  { status: 'shipped', share: 2 / 3, comment: 'Замовлення передано службі доставки' },
  { status: 'delivered', share: 1, comment: 'Замовлення доставлено' }
]
const COMMENTS = Object.fromEntries(STEPS.map(step => [step.status, step.comment]))
const BATCH_SIZE = 100

/** Випадковий час доставки, с (включно з межами) */
function randomDurationSec ({ minSec, maxSec } = config.delivery) {
  const low = Math.min(minSec, maxSec)
  const high = Math.max(minSec, maxSec)
  return crypto.randomInt(low, high + 1)
}

/** Розклад доставки для замовлення, оформленого в момент createdAt */
function planDelivery (createdAt = new Date(), durationSec = randomDurationSec()) {
  const start = createdAt.getTime()
  const plan = STEPS.map(step => ({
    status: step.status,
    at: new Date(start + Math.round(durationSec * step.share * 1000))
  }))
  return {
    durationSec,
    estimatedAt: plan[plan.length - 1].at,
    plan,
    nextStatus: plan[0].status,
    nextAt: plan[0].at,
    deliveredAt: null
  }
}

/** Скидає наступний етап (для скасованих замовлень доставка зупиняється) */
const STOP_DELIVERY = { 'delivery.nextStatus': null, 'delivery.nextAt': null }

/**
 * Переводить на наступний етап усі замовлення, яким настав час.
 * Якщо сервіс довго не працював, прострочені етапи проходяться по одному за кожну перевірку.
 * @returns {Promise<number>} кількість змінених замовлень
 */
async function advanceDueOrders (now = new Date()) {
  const due = await Order.find({
    status: { $in: Order.ACTIVE_STATUSES },
    'delivery.nextAt': { $lte: now }
  }).sort({ 'delivery.nextAt': 1 }).limit(BATCH_SIZE)

  let advanced = 0
  for (const order of due) {
    const step = order.delivery.nextStatus
    const plan = order.delivery.plan || []
    const index = plan.findIndex(item => item.status === step)
    if (index === -1) {
      // Пошкоджений розклад — зупиняємо імітацію для цього замовлення
      await Order.updateOne({ _id: order._id }, { $set: STOP_DELIVERY })
      continue
    }

    const following = plan[index + 1] || null
    const update = {
      status: step,
      'delivery.nextStatus': following ? following.status : null,
      'delivery.nextAt': following ? following.at : null
    }
    if (step === 'delivered') update['delivery.deliveredAt'] = now

    const result = await Order.updateOne(
      { _id: order._id, status: order.status, 'delivery.nextStatus': step },
      {
        $set: update,
        $push: { statusHistory: { status: step, changedAt: now, comment: COMMENTS[step] } }
      }
    )
    if (result.modifiedCount) {
      advanced++
      console.log(`[delivery] ${order.orderNumber}: ${order.status} -> ${step}`)
    }
  }
  return advanced
}

let timer = null
let running = false

/** Запускає фоновий процес імітації доставки */
function start ({ tickMs, minSec, maxSec } = config.delivery) {
  if (timer) return
  console.log(`[delivery] simulation on: ${formatDuration(minSec)} – ${formatDuration(maxSec)} per order, check every ${tickMs} ms`)
  timer = setInterval(async () => {
    if (running) return
    running = true
    try {
      await advanceDueOrders()
    } catch (error) {
      console.error(`[delivery] tick failed: ${error.message}`)
    } finally {
      running = false
    }
  }, tickMs)
  timer.unref()
}

function stop () {
  if (timer) clearInterval(timer)
  timer = null
}

module.exports = { randomDurationSec, planDelivery, advanceDueOrders, start, stop, STOP_DELIVERY, STEPS }
