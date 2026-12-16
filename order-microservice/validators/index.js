'use strict'

const { body, query } = require('express-validator')
const Order = require('../models/order')
const { SORT_OPTIONS } = require('../services/product.service')

const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/

const optionalText = (field, max, label) => query(field)
  .optional()
  .isString().withMessage(`${label}: очікується рядок`).bail()
  .trim()
  .isLength({ max }).withMessage(`${label}: не більше ${max} символів`)

const pagination = () => [
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('page: ціле число від 1').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit: ціле число від 1 до 100').toInt()
]

module.exports = {
  /** GET /products — пошук товарів за назвою, ціною, описом та атрибутами */
  searchProducts: [
    optionalText('q', 100, 'q'),
    optionalText('name', 100, 'name'),
    optionalText('description', 200, 'description'),
    optionalText('category', 100, 'category'),
    query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice: невід\'ємне число').toFloat(),
    query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice: невід\'ємне число').toFloat(),
    query('attr')
      .optional()
      .customSanitizer(value => (Array.isArray(value) ? value : [value]))
      .custom(values => values.length <= 10 && values.every(v => typeof v === 'string' && v.length <= 150))
      .withMessage('attr: до 10 значень у форматі "Назва:Значення"'),
    query('inStock').optional().isBoolean().withMessage('inStock: true або false').toBoolean(),
    query('sort').optional().isIn(Object.keys(SORT_OPTIONS))
      .withMessage(`sort: одне з ${Object.keys(SORT_OPTIONS).join(', ')}`),
    ...pagination()
  ],

  /** POST /orders — замовлення товару(-ів) */
  createOrder: [
    body('items')
      .isArray({ min: 1, max: 100 }).withMessage('items: список товарів (від 1 до 100 позицій)'),
    body('items.*.productId')
      .isMongoId().withMessage('items.productId: некоректний ідентифікатор товару')
      .customSanitizer(value => String(value).toLowerCase()),
    body('items.*.quantity')
      .isInt({ min: 1, max: 100 }).withMessage('items.quantity: ціле число від 1 до 100').toInt(),
    body('shippingAddress').optional().isObject().withMessage('shippingAddress: очікується об\'єкт'),
    body('shippingAddress.city').optional().isString().trim()
      .isLength({ max: 100 }).withMessage('shippingAddress.city: до 100 символів'),
    body('shippingAddress.street').optional().isString().trim()
      .isLength({ max: 200 }).withMessage('shippingAddress.street: до 200 символів'),
    body('shippingAddress.postalCode').optional().isString().trim()
      .custom(value => value === '' || /^\d{5}$/.test(value)).withMessage('shippingAddress.postalCode: 5 цифр'),
    body('contactPhone').optional().isString().trim()
      .custom(value => value === '' || PHONE_PATTERN.test(value)).withMessage('contactPhone: некоректний номер'),
    body('comment').optional().isString().trim()
      .isLength({ max: 500 }).withMessage('comment: до 500 символів')
  ],

  /** GET /orders — перегляд замовлень */
  listOrders: [
    query('status').optional().isIn(Order.STATUSES).withMessage(`status: одне з ${Order.STATUSES.join(', ')}`),
    ...pagination()
  ]
}
