'use strict'

const express = require('express')
const authenticate = require('../middlewares/auth')
const validate = require('../middlewares/validate')
const rules = require('../validators')
const indexController = require('../controllers')
const productController = require('../controllers/product')
const orderController = require('../controllers/order')

const router = express.Router()

router.get('/', indexController.health)

// Каталог товарів (публічний: шукати товари можна без входу)
router.get('/products', rules.searchProducts, validate, productController.search)
router.get('/products/facets', productController.facets)
router.get('/products/:id', productController.getById)

// Замовлення (потрібен JWT покупця)
router.post('/orders', authenticate, rules.createOrder, validate, orderController.create)
router.get('/orders', authenticate, rules.listOrders, validate, orderController.list)
router.get('/orders/:id', authenticate, orderController.getById)
router.patch('/orders/:id/cancel', authenticate, orderController.cancel)

module.exports = router
