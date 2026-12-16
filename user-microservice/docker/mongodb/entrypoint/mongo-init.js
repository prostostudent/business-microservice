// Виконується один раз під час першого запуску контейнера MongoDB
// (у базі MONGO_INITDB_DATABASE): створює користувача застосунку з правами readWrite.
const env = process.env

console.log('Creating user ' + env.MONGO_INITDB_USERNAME)

const user = db.createUser({
  user: env.MONGO_INITDB_USERNAME,
  pwd: env.MONGO_INITDB_PASSWORD,
  roles: [{ role: 'readWrite', db: env.MONGO_INITDB_DATABASE }],
  passwordDigestor: 'server'
})

console.log('Created', user)
