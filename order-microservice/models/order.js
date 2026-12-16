'use strict'

const mongoose = require('mongoose')
const softDelete = require('../plugins/soft-delete')

const { Schema } = mongoose

const ORDER_STATUSES = ['new', 'processing', 'shipped', 'delivered', 'cancelled']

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
  cancelledAt: { type: Date, default: null }
}, { timestamps: true, collection: 'orders' })

orderSchema.plugin(softDelete)
orderSchema.index({ customerId: 1, createdAt: -1 })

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
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  }
}

const Order = mongoose.model('Order', orderSchema)
Order.STATUSES = ORDER_STATUSES

module.exports = Order
