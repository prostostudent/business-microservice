'use strict'

const config = require('../config')
const { requestJson, UpstreamError } = require('../utils/upstream')

const { user, business } = config.services

async function checkService (service) {
  try {
    const { status, body } = await requestJson(service, '/', {
      headers: { accept: 'application/json' },
      timeoutMs: config.healthTimeoutMs
    })
    return { status: status === 200 ? 'up' : 'degraded', details: body }
  } catch (error) {
    return { status: 'down', details: { message: error.message } }
  }
}

module.exports = {
  /** GET /api — опис шлюзу та маршрутів */
  info (req, res) {
    res.json({
      service: config.serviceName,
      routes: {
        '/api/health': 'стан шлюзу та мікросервісів',
        '/api/auth/*': `${user.name}: реєстрація, вхід, оновлення токена, вихід`,
        '/api/customers/*': `${user.name}: особисті дані покупця`,
        '/api/products/*': `${business.name}: пошук і перегляд товарів`,
        '/api/orders/*': `${business.name}: замовлення покупця`,
        '/api/cabinet': 'особистий кабінет: профіль + останні замовлення (агрегація)'
      }
    })
  },

  /** GET /api/health — агрегований стан усіх мікросервісів */
  async health (req, res) {
    const [userStatus, businessStatus] = await Promise.all([checkService(user), checkService(business)])
    const allUp = userStatus.status === 'up' && businessStatus.status === 'up'

    res.status(allUp ? 200 : 503).json({
      service: config.serviceName,
      status: allUp ? 'ok' : 'degraded',
      services: {
        [user.name]: userStatus,
        [business.name]: businessStatus
      }
    })
  },

  /**
   * GET /api/cabinet — дані особистого кабінету одним запитом:
   * профіль покупця (User microservice) + останні замовлення (Business microservice).
   * Якщо сервіс замовлень недоступний, профіль усе одно повертається (часткова відповідь).
   */
  async cabinet (req, res) {
    const headers = {
      accept: 'application/json',
      authorization: req.get('authorization') || '',
      'x-request-id': req.id
    }

    const [profile, orders] = await Promise.allSettled([
      requestJson(user, '/customers/me', { headers }),
      requestJson(business, '/orders?limit=5', { headers })
    ])

    if (profile.status === 'rejected') throw profile.reason
    if (profile.value.status !== 200) {
      return res.status(profile.value.status).json(profile.value.body)
    }

    const warnings = []
    let recentOrders = []
    let ordersTotal = 0
    if (orders.status === 'fulfilled' && orders.value.status === 200) {
      recentOrders = orders.value.body.items
      ordersTotal = orders.value.body.total
    } else {
      const reason = orders.status === 'rejected'
        ? orders.reason
        : new UpstreamError(orders.value.status, orders.value.body?.message || 'Помилка сервісу замовлень')
      warnings.push(`Замовлення тимчасово недоступні: ${reason.message}`)
    }

    res.json({
      customer: profile.value.body.customer,
      recentOrders,
      ordersTotal,
      warnings
    })
  }
}
