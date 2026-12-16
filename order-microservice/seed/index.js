'use strict'

const Product = require('../models/product')
const products = require('./products.json')

/** Заповнює каталог демонстраційними товарами, якщо він порожній */
async function seedProductsIfEmpty () {
  const count = await Product.estimatedDocumentCount()
  if (count > 0) return 0
  await Product.insertMany(products)
  console.log(`[seed] inserted ${products.length} products`)
  return products.length
}

/** Перезаписує каталог: оновлює товари за SKU, додає відсутні */
async function reseedProducts () {
  const operations = products.map(product => ({
    updateOne: { filter: { sku: product.sku }, update: { $set: product }, upsert: true }
  }))
  const result = await Product.bulkWrite(operations)
  console.log(`[seed] upserted ${result.upsertedCount}, updated ${result.modifiedCount} products`)
}

module.exports = { seedProductsIfEmpty, reseedProducts }
