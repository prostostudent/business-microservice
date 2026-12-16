'use strict'

const express = require('express')
const authenticate = require('../middlewares/auth')
const validate = require('../middlewares/validate')
const rules = require('../validators/customer.validators')
const indexController = require('../controllers')
const authController = require('../controllers/auth')
const customerController = require('../controllers/customer')

const router = express.Router()

router.get('/', indexController.health)

// Автентифікація
router.post('/auth/register', rules.register, validate, authController.register)
router.post('/auth/login', rules.login, validate, authController.login)
router.post('/auth/refresh', rules.refreshToken, validate, authController.refresh)
router.post('/auth/logout', rules.refreshToken, validate, authController.logout)

// Особистий кабінет покупця (потрібен JWT)
router.get('/customers/me', authenticate, customerController.getProfile)
router.put('/customers/me', authenticate, rules.updateProfile, validate, customerController.updateProfile)
router.put('/customers/me/password', authenticate, rules.changePassword, validate, customerController.changePassword)
router.delete('/customers/me', authenticate, customerController.deleteAccount)

module.exports = router
