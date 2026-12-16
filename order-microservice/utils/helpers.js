'use strict'

/** Екранує спецсимволи, щоб рядок користувача шукався в RegExp буквально */
function escapeRegex (value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Округлення грошових сум до копійок */
function roundMoney (value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

/** Номер замовлення для людини: ORD-20261216-7K3QZP */
function generateOrderNumber (date = new Date()) {
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
  const random = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0')
  return `ORD-${ymd}-${random}`
}

function paginate (page, limit, total) {
  return { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
}

module.exports = { escapeRegex, roundMoney, generateOrderNumber, paginate }
