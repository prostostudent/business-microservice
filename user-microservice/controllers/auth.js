'use strict'

const { matchedData } = require('express-validator')
const authService = require('../services/auth.service')

module.exports = {
  /** POST /auth/register — реєстрація покупця */
  async register (req, res) {
    const customer = await authService.register(matchedData(req))
    res.status(201).json({ status: 201, customer: customer.toProfile() })
  },

  /** POST /auth/login — вхід, повертає JWT */
  async login (req, res) {
    const result = await authService.login(matchedData(req), req.get('user-agent'))
    res.status(200).json(result)
  },

  /** POST /auth/refresh — новий access JWT за refresh-токеном */
  async refresh (req, res) {
    const { refreshToken } = matchedData(req)
    const session = await authService.refresh(refreshToken, req.get('user-agent'))
    res.status(200).json(session)
  },

  /** POST /auth/logout — анулювання refresh-токена */
  async logout (req, res) {
    const { refreshToken } = matchedData(req)
    await authService.logout(refreshToken)
    res.status(204).end()
  }
}
