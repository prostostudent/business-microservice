'use strict'

const Product = require('../models/product')
const products = require('./products.json')

/** Товар із сиду: початковий залишок дорівнює залишку в сиді */
function withInitialStock (product) {
  return { ...product, initialStock: product.stock }
}

/** Заповнює каталог демонстраційними товарами, якщо він порожній */
async function seedProductsIfEmpty () {
  const count = await Product.estimatedDocumentCount()
  if (count > 0) return 0
  await Product.insertMany(products.map(withInitialStock))
  console.log(`[seed] inserted ${products.length} products`)
  return products.length
}

/**
 * Для товарів, створених до появи поповнення складу, задає початковий залишок:
 * зі сиду (за SKU), а для інших товарів — поточний залишок.
 */
async function ensureInitialStock () {
  const missing = await Product.find({ initialStock: null }).select('sku stock')
  if (!missing.length) return 0
  const seedStock = new Map(products.map(product => [product.sku.toUpperCase(), product.stock]))
  await Product.bulkWrite(missing.map(product => ({
    updateOne: {
      filter: { _id: product._id },
      update: { $set: { initialStock: seedStock.get(product.sku) ?? product.stock } }
    }
  })))
  console.log(`[seed] initial stock set for ${missing.length} products`)
  return missing.length
}

/** Перезаписує каталог: оновлює товари за SKU, додає відсутні; залишки — як у сиді */
async function reseedProducts () {
  const operations = products.map(product => ({
    updateOne: {
      filter: { sku: product.sku },
      update: { $set: { ...withInitialStock(product), 'restock.nextAt': null } },
      upsert: true
    }
  }))
  const result = await Product.bulkWrite(operations)
  console.log(`[seed] upserted ${result.upsertedCount}, updated ${result.modifiedCount} products`)
}

module.exports = { seedProductsIfEmpty, ensureInitialStock, reseedProducts }
