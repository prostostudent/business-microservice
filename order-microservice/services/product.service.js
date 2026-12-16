'use strict'

const mongoose = require('mongoose')
const Product = require('../models/product')
const HttpError = require('../utils/http-error')
const { escapeRegex, paginate } = require('../utils/helpers')

const SORT_OPTIONS = {
  name_asc: { name: 1 },
  name_desc: { name: -1 },
  price_asc: { price: 1, name: 1 },
  price_desc: { price: -1, name: 1 },
  newest: { createdAt: -1 }
}

const contains = value => ({ $regex: escapeRegex(value), $options: 'i' })
const equalsIgnoreCase = value => ({ $regex: `^${escapeRegex(value)}$`, $options: 'i' })

/**
 * Будує фільтр MongoDB з параметрів пошуку.
 *  q           — загальний пошук у назві, описі та значеннях атрибутів
 *  name        — частина назви
 *  description — частина опису
 *  minPrice / maxPrice — діапазон ціни
 *  category    — категорія
 *  attr        — атрибути у форматі "Назва:Значення" (або лише "Значення"), можна кілька
 *  inStock     — лише товари в наявності
 */
function buildFilter ({ q, name, description, minPrice, maxPrice, category, attr = [], inStock }) {
  const conditions = [{ isActive: true }]

  if (q) {
    conditions.push({
      $or: [
        { name: contains(q) },
        { description: contains(q) },
        { 'attributes.value': contains(q) }
      ]
    })
  }
  if (name) conditions.push({ name: contains(name) })
  if (description) conditions.push({ description: contains(description) })
  if (category) conditions.push({ category: equalsIgnoreCase(category) })

  if (minPrice !== undefined || maxPrice !== undefined) {
    const price = {}
    if (minPrice !== undefined) price.$gte = minPrice
    if (maxPrice !== undefined) price.$lte = maxPrice
    conditions.push({ price })
  }

  for (const item of attr) {
    const separator = item.indexOf(':')
    if (separator > 0) {
      const attrName = item.slice(0, separator).trim()
      const attrValue = item.slice(separator + 1).trim()
      conditions.push({
        attributes: { $elemMatch: { name: equalsIgnoreCase(attrName), value: equalsIgnoreCase(attrValue) } }
      })
    } else if (item.trim()) {
      conditions.push({ 'attributes.value': equalsIgnoreCase(item.trim()) })
    }
  }

  if (inStock) conditions.push({ stock: { $gt: 0 } })

  return { $and: conditions }
}

async function search (params) {
  if (params.minPrice !== undefined && params.maxPrice !== undefined && params.minPrice > params.maxPrice) {
    throw HttpError.badRequest('Мінімальна ціна не може перевищувати максимальну')
  }

  const page = params.page || 1
  const limit = params.limit || 12
  const filter = buildFilter(params)
  const sort = SORT_OPTIONS[params.sort] || SORT_OPTIONS.name_asc

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter)
  ])

  return { items: items.map(product => product.toDto()), ...paginate(page, limit, total) }
}

async function getById (id) {
  if (!mongoose.isValidObjectId(id)) throw HttpError.notFound('Товар не знайдено')
  const product = await Product.findOne({ _id: id, isActive: true })
  if (!product) throw HttpError.notFound('Товар не знайдено')
  return product
}

/**
 * Дані для фільтрів пошуку: категорії, атрибути з можливими значеннями, діапазон цін.
 */
async function getFacets () {
  const [categories, attributes, priceRange] = await Promise.all([
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Product.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$attributes' },
      { $group: { _id: '$attributes.name', values: { $addToSet: '$attributes.value' } } },
      { $sort: { _id: 1 } }
    ]),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }
    ])
  ])

  const collator = new Intl.Collator('uk', { numeric: true })
  return {
    categories: categories.map(item => ({ name: item._id, count: item.count })),
    attributes: attributes.map(item => ({ name: item._id, values: item.values.sort(collator.compare) })),
    price: { min: priceRange[0]?.min ?? 0, max: priceRange[0]?.max ?? 0 }
  }
}

module.exports = { search, getById, getFacets, SORT_OPTIONS }
