'use strict'

const config = require('../config')

/** Помилка зв'язку з мікросервісом (недоступний / не відповів вчасно) */
class UpstreamError extends Error {
  constructor (status, message) {
    super(message)
    this.name = 'UpstreamError'
    this.status = status
  }
}

// Заголовки запиту, які передаються мікросервісам
const FORWARDED_REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'accept-language', 'user-agent']
// Заголовки відповіді мікросервісу, які повертаються клієнту
const FORWARDED_RESPONSE_HEADERS = ['content-type', 'cache-control', 'location']

/**
 * HTTP-запит до мікросервісу через fetch з тайм-аутом.
 * @returns {Promise<Response>}
 */
async function request (service, path, { method = 'GET', headers = {}, body, timeoutMs = config.proxyTimeoutMs } = {}) {
  const url = `${service.url}${path}`
  try {
    return await fetch(url, {
      method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new UpstreamError(504, `Сервіс ${service.name} не відповів вчасно`)
    }
    throw new UpstreamError(503, `Сервіс ${service.name} тимчасово недоступний`)
  }
}

/** Запит до мікросервісу з розбором JSON-відповіді */
async function requestJson (service, path, options) {
  const response = await request(service, path, options)
  const text = await response.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = { message: text }
  }
  return { status: response.status, body }
}

/** Заголовки вхідного запиту для передачі мікросервісу */
function pickRequestHeaders (req) {
  const headers = {}
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.get(name)
    if (value) headers[name] = value
  }
  headers['x-request-id'] = req.id
  headers['x-forwarded-for'] = req.ip
  headers['x-forwarded-proto'] = req.protocol
  return headers
}

/**
 * Middleware-проксі: передає запит мікросервісу без змін і повертає його відповідь.
 * Приклад: app.use('/api/orders', proxyTo(services.business, '/orders'))
 *   GET /api/orders/123?x=1  →  GET http://order-service:8800/orders/123?x=1
 */
function proxyTo (service, targetPrefix) {
  return async function proxy (req, res, next) {
    try {
      // req.url — частина шляху після префікса маршруту ("/", "/123", "/?q=1")
      const suffix = req.url.replace(/^\/(?=\?|$)/, '')
      const hasBody = !['GET', 'HEAD'].includes(req.method) && Buffer.isBuffer(req.body) && req.body.length > 0

      const upstream = await request(service, `${targetPrefix}${suffix}`, {
        method: req.method,
        headers: pickRequestHeaders(req),
        body: hasBody ? req.body : undefined
      })

      res.status(upstream.status)
      for (const name of FORWARDED_RESPONSE_HEADERS) {
        const value = upstream.headers.get(name)
        if (value) res.set(name, value)
      }
      const payload = Buffer.from(await upstream.arrayBuffer())
      if (upstream.status === 204 || payload.length === 0) return res.end()
      res.send(payload)
    } catch (error) {
      next(error)
    }
  }
}

module.exports = { request, requestJson, proxyTo, pickRequestHeaders, UpstreamError }
