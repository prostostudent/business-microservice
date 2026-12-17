'use strict'

const crypto = require('node:crypto')
const config = require('../config')
const Product = require('../models/product')
const { formatDuration } = require('../utils/helpers')

/**
 * Імітація постачальника (поповнення складу).
 *
 * Коли товар закінчився (stock = 0), через випадкові [RESTOCK_MIN_SEC, RESTOCK_MAX_SEC]
 * (типово 30 с – 2 хв) надходить 1 одиниця; далі по 1 одиниці через нові випадкові
 * проміжки, доки залишок не повернеться до початкового (initialStock).
 * Час наступної поставки зберігається в товарі (restock.nextAt), тож переживає перезапуск.
 * Фоновий процес кожні RESTOCK_TICK_MS мс:
 *   1) планує поставку для товарів, що закінчились і ще не чекають її;
 *   2) додає по 1 одиниці товарам, яким настав час поставки.
 */
const BATCH_SIZE = 100

function randomDelaySec ({ minSec, maxSec } = config.restock) {
  const low = Math.min(minSec, maxSec)
  const high = Math.max(minSec, maxSec)
  return crypto.randomInt(low, high + 1)
}

function nextRestockAt (from = new Date()) {
  return new Date(from.getTime() + randomDelaySec() * 1000)
}

/** Умова «товар закінчився і поставку ще не заплановано» */
const NEEDS_SCHEDULE = { isActive: true, stock: { $lte: 0 }, initialStock: { $gt: 0 }, 'restock.nextAt': null }

/** Планує поставку для товарів, що закінчились (кожному — свій випадковий час) */
async function scheduleEmpty (productIds) {
  const filter = productIds ? { ...NEEDS_SCHEDULE, _id: { $in: productIds } } : NEEDS_SCHEDULE
  const empty = await Product.find(filter).select('_id sku').limit(BATCH_SIZE)
  let scheduled = 0
  for (const product of empty) {
    const nextAt = nextRestockAt()
    const result = await Product.updateOne({ _id: product._id, ...NEEDS_SCHEDULE }, { $set: { 'restock.nextAt': nextAt } })
    if (result.modifiedCount) {
      scheduled++
      console.log(`[restock] ${product.sku}: out of stock, next delivery in ${formatDuration((nextAt - Date.now()) / 1000)}`)
    }
  }
  return scheduled
}

/**
 * Додає по 1 одиниці товарам, яким настав час поставки, і планує наступну,
 * якщо залишок ще менший за початковий. Оновлення атомарне (конвеєр оновлення MongoDB),
 * тому одночасне резервування товару покупцем не губиться.
 */
async function deliverDue (now = new Date()) {
  const due = await Product.find({ 'restock.nextAt': { $lte: now } }).select('_id sku restock').limit(BATCH_SIZE)
  let delivered = 0
  for (const product of due) {
    const following = nextRestockAt(now)
    const updated = await Product.findOneAndUpdate(
      { _id: product._id, 'restock.nextAt': product.restock.nextAt },
      [
        {
          $set: {
            stock: { $cond: [{ $lt: ['$stock', '$initialStock'] }, { $add: ['$stock', 1] }, '$stock'] },
            'restock.lastAt': now
          }
        },
        { $set: { 'restock.nextAt': { $cond: [{ $lt: ['$stock', '$initialStock'] }, following, null] } } }
      ],
      { returnDocument: 'after', updatePipeline: true }
    )
    if (updated) {
      delivered++
      const next = updated.restock.nextAt ? `, next in ${formatDuration((updated.restock.nextAt - now) / 1000)}` : ', restocked'
      console.log(`[restock] ${updated.sku}: +1 -> stock ${updated.stock}/${updated.initialStock}${next}`)
    }
  }
  return delivered
}

async function tick () {
  await scheduleEmpty()
  await deliverDue()
}

let timer = null
let running = false

function start ({ tickMs, minSec, maxSec } = config.restock) {
  if (timer) return
  console.log(`[restock] simulation on: +1 item every ${formatDuration(minSec)} – ${formatDuration(maxSec)} until initial stock, check every ${tickMs} ms`)
  timer = setInterval(async () => {
    if (running) return
    running = true
    try {
      await tick()
    } catch (error) {
      console.error(`[restock] tick failed: ${error.message}`)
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

module.exports = { randomDelaySec, scheduleEmpty, deliverDue, tick, start, stop }
