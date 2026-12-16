'use strict'

const express = require('express')
const logger = require('morgan')
const config = require('./config')
const routes = require('./routes')
const notFound = require('./middlewares/not-found')
const errorHandler = require('./middlewares/error')

const app = express()

app.disable('x-powered-by')
app.use(logger(config.production ? 'combined' : 'dev'))
app.use(express.json({ limit: '100kb' }))

app.use('/', routes)

app.use(notFound)
app.use(errorHandler)

module.exports = app
