'use strict'

const CustomerSnapshot = require('../models/customer-snapshot')

/**
 * Підтримка локальної копії даних покупця за подіями Користувацького мікросервісу.
 */

function isOlder (snapshot, occurredAt) {
  return snapshot?.syncedAt && occurredAt && new Date(occurredAt) < snapshot.syncedAt
}

/** customer.registered / customer.updated */
async function upsertFromEvent (data, event) {
  const existing = await CustomerSnapshot.findOne({ customerId: data.customerId })
  if (existing?.isDeleted) return // покупця вже видалено — дані не відновлюємо
  if (isOlder(existing, event.occurredAt)) return // застаріла подія

  await CustomerSnapshot.updateOne(
    { customerId: data.customerId },
    {
      $set: {
        email: data.email || '',
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phone: data.phone || '',
        address: {
          city: data.address?.city || '',
          street: data.address?.street || '',
          postalCode: data.address?.postalCode || ''
        },
        syncedAt: new Date(event.occurredAt || Date.now())
      }
    },
    { upsert: true }
  )
}

/** customer.logged_in */
async function markLoggedIn (data) {
  await CustomerSnapshot.updateOne(
    { customerId: data.customerId, isDeleted: false },
    { $set: { lastLoginAt: new Date(data.loggedInAt || Date.now()) } }
  )
}

/** customer.deleted — стираємо особисті дані, лишаємо позначку про видалення */
async function markDeleted (data) {
  await CustomerSnapshot.updateOne(
    { customerId: data.customerId },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(data.deletedAt || Date.now()),
        email: '',
        firstName: '',
        lastName: '',
        phone: '',
        address: { city: '', street: '', postalCode: '' }
      }
    },
    { upsert: true }
  )
}

async function findActive (customerId) {
  return CustomerSnapshot.findOne({ customerId, isDeleted: false })
}

async function isDeleted (customerId) {
  return Boolean(await CustomerSnapshot.exists({ customerId, isDeleted: true }))
}

module.exports = { upsertFromEvent, markLoggedIn, markDeleted, findActive, isDeleted }
