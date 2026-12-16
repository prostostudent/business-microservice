'use strict'

// Ручне оновлення каталогу: npm run seed
// (у Docker: docker compose exec node-app npm run seed)
const config = require('../config')
const db = require('../db')
const { reseedProducts } = require('./index')

db.connect(config.db, { retries: 3 })
  .then(() => reseedProducts())
  .then(() => db.disconnect())
  .catch(error => {
    console.error('[seed] failed:', error.message)
    process.exit(1)
  })
