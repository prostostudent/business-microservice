'use strict'

const mongoose = require('mongoose')

const { Schema } = mongoose

const attributeSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 50 },
  value: { type: String, required: true, trim: true, maxlength: 100 }
}, { _id: false })

/**
 * Товар каталогу. Пошук — за назвою, ціною, описом та атрибутами
 * (атрибути — довільні пари "назва: значення", напр. "Колір: Чорний").
 */
const productSchema = new Schema({
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 32 },
  name: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, default: '', maxlength: 5000 },
  category: { type: String, required: true, trim: true, maxlength: 100 },
  price: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'UAH' },
  attributes: { type: [attributeSchema], default: [] },
  stock: { type: Number, required: true, min: 0, default: 0 },
  // Початковий залишок: до цього рівня склад поповнюється після того, як товар закінчився
  initialStock: { type: Number, min: 0, default: null },
  // Імітація поставок (services/restock.service.js): коли надійде наступна одиниця товару
  restock: {
    nextAt: { type: Date, default: null },
    lastAt: { type: Date, default: null }
  },
  isActive: { type: Boolean, default: true }
}, { timestamps: true, collection: 'products' })

productSchema.index({ category: 1, price: 1 })
productSchema.index({ price: 1 })
productSchema.index({ 'attributes.name': 1, 'attributes.value': 1 })
productSchema.index({ 'restock.nextAt': 1 })

/** Очікувана поставка: коли надійде наступна одиниця і скільки секунд лишилось */
productSchema.methods.restockDto = function (now = Date.now()) {
  const nextAt = this.restock?.nextAt
  if (!nextAt) return null
  return {
    nextAt,
    remainingSec: Math.max(0, Math.ceil((nextAt.getTime() - now) / 1000)),
    quantity: 1
  }
}

productSchema.methods.toDto = function () {
  return {
    id: this.id,
    sku: this.sku,
    name: this.name,
    description: this.description,
    category: this.category,
    price: this.price,
    currency: this.currency,
    attributes: this.attributes.map(({ name, value }) => ({ name, value })),
    stock: this.stock,
    inStock: this.stock > 0,
    initialStock: this.initialStock,
    restock: this.restockDto(),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  }
}

module.exports = mongoose.model('Product', productSchema)
