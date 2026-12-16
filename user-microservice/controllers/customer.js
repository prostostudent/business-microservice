'use strict'

const { matchedData } = require('express-validator')
const customerService = require('../services/customer.service')

module.exports = {
  /** GET /customers/me — особисті дані покупця */
  async getProfile (req, res) {
    const customer = await customerService.getById(req.auth.customerId)
    res.status(200).json({ customer: customer.toProfile() })
  },

  /** PUT /customers/me — зміна особистих даних */
  async updateProfile (req, res) {
    const data = matchedData(req, { includeOptionals: false })
    const customer = await customerService.updateProfile(req.auth.customerId, data)
    res.status(200).json({ status: 200, message: 'Особисті дані оновлено', customer: customer.toProfile() })
  },

  /** PUT /customers/me/password — зміна пароля */
  async changePassword (req, res) {
    await customerService.changePassword(req.auth.customerId, matchedData(req))
    res.status(200).json({ status: 200, message: 'Пароль змінено' })
  },

  /** DELETE /customers/me — повне видалення особистих даних покупця */
  async deleteAccount (req, res) {
    await customerService.deleteAccount(req.auth.customerId)
    res.status(200).json({
      status: 200,
      message: 'Особисті дані покупця видалено. Замовлення буде позначено як видалені (soft delete) у сервісі замовлень.'
    })
  }
}
