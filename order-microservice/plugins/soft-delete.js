'use strict'

/**
 * Mongoose-плагін soft delete.
 *
 * Додає поля isDeleted / deletedAt і автоматично приховує "видалені" документи
 * в усіх запитах (find, findOne, count, update, aggregate). Документи фізично
 * лишаються в колекції. Щоб побачити їх, передайте опцію запиту { withDeleted: true }:
 *   Order.find({ customerId }).setOptions({ withDeleted: true })
 */
module.exports = function softDeletePlugin (schema) {
  schema.add({
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null }
  })

  function excludeDeleted () {
    if (this.getOptions().withDeleted) return
    if (this.getFilter().isDeleted === undefined) {
      this.where({ isDeleted: false })
    }
  }

  const queryOperations = [
    'find', 'findOne', 'findOneAndUpdate', 'countDocuments',
    'updateOne', 'updateMany'
  ]
  for (const operation of queryOperations) {
    schema.pre(operation, excludeDeleted)
  }

  schema.pre('aggregate', function () {
    if (this.options.withDeleted) return
    this.pipeline().unshift({ $match: { isDeleted: false } })
  })

  /** Позначає документи як видалені; повертає кількість змінених */
  schema.statics.softDeleteMany = async function (filter) {
    const result = await this.updateMany(
      { ...filter, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    )
    return result.modifiedCount
  }
}
