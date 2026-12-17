'use strict'

const mongoose = require('mongoose')
const softDelete = require('../plugins/soft-delete')

const { Schema } = mongoose

const ORDER_STATUSES = ['new', 'processing', 'shipped', 'delivered', 'cancelled']
// Статуси, у яких замовлення ще в дорозі (доставку можна імітувати далі)
const ACTIVE_STATUSES = ['new', 'processing', 'shipped']
const DELIVERY_STEPS = ['processing', 'shipped', 'delivered']

const orderItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  sku: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  subtotal: { type: Number, required: true, min: 0 }
}, { _id: false })

const statusChangeSchema = new Schema({
  status: { type: String, enum: ORDER_STATUSES, required: true },
  changedAt: { type: Date, default: Date.now },
  comment: { type: String, default: '' }
}, { _id: false })

/** Запланований етап доставки: коли замовлення має перейти в статус */
const deliveryStepSchema = new Schema({
  status: { type: String, enum: DELIVERY_STEPS, required: true },
  at: { type: Date, required: true }
}, { _id: false })

/**
 * Замовлення покупця.
 * customerId — id покупця з Користувацького мікросервісу (окрема БД, тому без ref).
 * Контактні дані та адреса копіюються в замовлення на момент оформлення.
 * Замовлення видаленого покупця позначаються як видалені (soft delete), а не стираються.
 */
const orderSchema = new Schema({
  orderNumber: { type: String, required: true, unique: true },
  customerId: { type: String, required: true, index: true },
  customer: {
    fullName: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' }
  },
  shippingAddress: {
    city: { type: String, required: true },
    street: { type: String, required: true },
    postalCode: { type: String, default: '' }
  },
  items: {
    type: [orderItemSchema],
    validate: [items => items.length > 0, 'Замовлення має містити хоча б один товар']
  },
  totalAmount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'UAH' },
  status: { type: String, enum: ORDER_STATUSES, default: 'new', index: true },
  statusHistory: { type: [statusChangeSchema], default: [] },
  comment: { type: String, trim: true, default: '', maxlength: 500 },
  cancelledAt: { type: Date, default: null },
  // Імітація доставки (services/delivery.service.js): випадковий час доставки та розклад етапів.
  // nextStatus/nextAt — наступний етап; за ними фоновий процес знаходить замовлення, яким пора змінити статус.
  delivery: {
    durationSec: { type: Number, default: null },
    estimatedAt: { type: Date, default: null },
    plan: { type: [deliveryStepSchema], default: undefined },
    nextStatus: { type: String, enum: [...DELIVERY_STEPS, null], default: null },
    nextAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null }
  }
}, { timestamps: true, collection: 'orders' })

orderSchema.plugin(softDelete)
orderSchema.index({ customerId: 1, createdAt: -1 })
orderSchema.index({ 'delivery.nextAt': 1 })

/** Дані про доставку для клієнта: орієнтовний час і скільки ще чекати */
orderSchema.methods.deliveryDto = function (now = Date.now()) {
  const delivery = this.delivery
  if (!delivery?.estimatedAt) return null

  let remainingSec = null
  if (ACTIVE_STATUSES.includes(this.status)) {
    remainingSec = Math.max(0, Math.ceil((delivery.estimatedAt.getTime() - now) / 1000))
  } else if (this.status === 'delivered') {
    remainingSec = 0
  }

  return {
    durationSec: delivery.durationSec,
    estimatedAt: delivery.estimatedAt,
    remainingSec,
    deliveredAt: delivery.deliveredAt,
    plan: (delivery.plan || []).map(({ status, at }) => ({ status, at }))
  }
}

orderSchema.methods.toDto = function () {
  return {
    id: this.id,
    orderNumber: this.orderNumber,
    customerId: this.customerId,
    customer: {
      fullName: this.customer.fullName,
      email: this.customer.email,
      phone: this.customer.phone
    },
    shippingAddress: {
      city: this.shippingAddress.city,
      street: this.shippingAddress.street,
      postalCode: this.shippingAddress.postalCode
    },
    items: this.items.map(item => ({
      productId: String(item.productId),
      sku: item.sku,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      subtotal: item.subtotal
    })),
    itemsCount: this.items.reduce((sum, item) => sum + item.quantity, 0),
    totalAmount: this.totalAmount,
    currency: this.currency,
    status: this.status,
    statusHistory: this.statusHistory.map(({ status, changedAt, comment }) => ({ status, changedAt, comment })),
    comment: this.comment,
    cancelledAt: this.cancelledAt,
    delivery: this.deliveryDto(),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  }
}

const Order = mongoose.model('Order', orderSchema)
Order.STATUSES = ORDER_STATUSES
Order.ACTIVE_STATUSES = ACTIVE_STATUSES
Order.DELIVERY_STEPS = DELIVERY_STEPS

module.exports = Order
