'use strict'

const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const logger = require('morgan')
const config = require('./config')
const requestId = require('./middlewares/request-id')
const notFound = require('./middlewares/not-found')
const errorHandler = require('./middlewares/error')
const routes = require('./routes')

const app = express()

app.disable('x-powered-by')
app.set('trust proxy', 'loopback, uniquelocal')

app.use(requestId)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({
  origin: config.corsOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'Accept', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 600
}))

logger.token('id', req => req.id)
app.use(logger(config.production
  ? ':remote-addr :id ":method :url" :status :res[content-length] - :response-time ms'
  : ':id :method :url :status :response-time ms'))

app.get('/', (req, res) => res.redirect('/api'))
app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

module.exports = app
