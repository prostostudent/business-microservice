'use strict'

const express = require('express')
const config = require('../config')
const gateway = require('../controllers/gateway')
const { proxyTo } = require('../utils/upstream')

const { user, business } = config.services
const router = express.Router()

// Власні маршрути шлюзу
router.get('/', gateway.info)
router.get('/health', gateway.health)
router.get('/cabinet', gateway.cabinet)

// Тіло запиту передається мікросервісу без змін (як Buffer)
router.use(express.raw({ type: () => true, limit: '1mb' }))

// Користувацький мікросервіс (Покупець)
router.use('/auth', proxyTo(user, '/auth'))
router.use('/customers', proxyTo(user, '/customers'))

// Бізнес мікросервіс (Замовлення товару)
router.use('/products', proxyTo(business, '/products'))
router.use('/orders', proxyTo(business, '/orders'))

module.exports = router
