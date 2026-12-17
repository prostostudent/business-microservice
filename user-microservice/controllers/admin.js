'use strict'

const adminService = require('../services/admin.service')

module.exports = {
  /** GET /admin/customers/:id — що зберігається про покупця в БД сервісу (службовий звіт) */
  async customerData (req, res) {
    res.status(200).json(await adminService.getStoredCustomerData(req.params.id))
  }
}
