'use strict'

const { matchedData } = require('express-validator')
const orderService = require('../services/order.service')
const { formatDuration } = require('../utils/helpers')

module.exports = {
  /** POST /orders — замовлення товару(-ів) */
  async create (req, res) {
    const order = await orderService.createOrder(req.auth, matchedData(req, { locations: ['body'] }))
    const dto = order.toDto()
    const eta = dto.delivery ? `. Орієнтовна доставка через ≈ ${formatDuration(dto.delivery.remainingSec)}` : ''
    res.status(201).json({ status: 201, message: `Замовлення ${order.orderNumber} оформлено${eta}`, order: dto })
  },

  /** GET /orders — замовлення покупця (особистий кабінет) */
  async list (req, res) {
    const params = matchedData(req, { locations: ['query'] })
    res.status(200).json(await orderService.listOrders(req.auth, params))
  },

  /** GET /orders/:id — деталі замовлення */
  async getById (req, res) {
    const order = await orderService.getOrder(req.auth, req.params.id)
    res.status(200).json({ order: order.toDto() })
  },

  /** PATCH /orders/:id/cancel — скасування нового замовлення */
  async cancel (req, res) {
    const order = await orderService.cancelOrder(req.auth, req.params.id)
    res.status(200).json({ status: 200, message: `Замовлення ${order.orderNumber} скасовано`, order: order.toDto() })
  }
}
