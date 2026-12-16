'use strict'

const { matchedData } = require('express-validator')
const productService = require('../services/product.service')

module.exports = {
  /** GET /products — пошук товарів */
  async search (req, res) {
    const params = matchedData(req, { locations: ['query'] })
    res.status(200).json(await productService.search(params))
  },

  /** GET /products/facets — значення для фільтрів пошуку */
  async facets (req, res) {
    res.status(200).json(await productService.getFacets())
  },

  /** GET /products/:id — картка товару */
  async getById (req, res) {
    const product = await productService.getById(req.params.id)
    res.status(200).json({ product: product.toDto() })
  }
}
