'use strict'

const adminService = require('../services/admin.service')

module.exports = {
  /** GET /admin/customers/:customerId/orders — замовлення покупця в БД разом із soft-deleted (службовий звіт) */
  async customerData (req, res) {
    res.status(200).json(await adminService.getStoredCustomerData(req.params.customerId))
  }
}
