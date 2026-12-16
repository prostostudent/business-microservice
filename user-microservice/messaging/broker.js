'use strict'

const { EventEmitter } = require('node:events')
const amqplib = require('amqplib')

/**
 * Обгортка над з'єднанням з RabbitMQ.
 *
 * Топологія (однакова для обох мікросервісів):
 *  - topic exchange `shop.events` — сюди сервіси публікують свої події
 *    з routing key вигляду `<сутність>.<подія>` (customer.deleted, order.created ...);
 *  - кожен сервіс має власну durable-чергу (user-service.events / order-service.events),
 *    прив'язану до exchange потрібними шаблонами routing key;
 *  - повідомлення, які не вдалося обробити двічі, потрапляють у dead-letter
 *    exchange `shop.events.dlx` і чергу `shop.events.dead-letters`.
 *
 * Перепідключення виконує сам amqplib (опція recovery): після кожного
 * (повторного) з'єднання викликається setupTopology, що заново створює канали
 * та споживача. Тому HTTP API сервісу працює навіть тоді, коли RabbitMQ ще не запущено.
 */
class MessageBroker extends EventEmitter {
  constructor (config, serviceName) {
    super()
    this.config = config
    this.serviceName = serviceName
    this.connection = null
    this.publishChannel = null
    this.consumer = null
    this.connected = false
  }

  get url () {
    const { user, password, host, port, vhost } = this.config
    return `amqp://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(vhost)}`
  }

  get deadLetterExchange () {
    return `${this.config.exchange}.dlx`
  }

  /**
   * @param {{ queue: string, bindings: string[], onMessage: Function, prefetch?: number } | null} consumer
   */
  async start (consumer = null) {
    this.consumer = consumer

    this.connection = await amqplib.connect(this.url, {
      recovery: {
        waitForConnect: false,
        initialDelay: 1000,
        maxDelay: 15000,
        maxRetries: Infinity,
        setup: model => this.setupTopology(model)
      }
    })

    this.connection.on('connect', () => {
      console.log(`[amq] connected to RabbitMQ ${this.config.host}:${this.config.port}`)
    })
    this.connection.on('disconnect', error => {
      this.markDisconnected()
      console.warn(`[amq] disconnected: ${error ? error.message : 'connection closed'}`)
    })
    this.connection.on('connect-failed', error => {
      console.warn(`[amq] connection attempt failed: ${error.message}`)
    })
    this.connection.on('error', error => {
      console.warn(`[amq] connection error: ${error.message}`)
    })
    this.connection.on('handler-error', (error, event) => {
      console.error(`[amq] listener for "${event}" failed: ${error.message}`)
    })
  }

  markDisconnected () {
    this.connected = false
    this.publishChannel = null
  }

  async setupTopology (model) {
    const { exchange } = this.config
    const deadLetterQueue = `${exchange}.dead-letters`

    const publishChannel = await model.createConfirmChannel()
    publishChannel.on('error', error => console.warn(`[amq] publish channel error: ${error.message}`))
    publishChannel.on('close', () => {
      if (this.publishChannel === publishChannel) this.markDisconnected()
    })

    await publishChannel.assertExchange(exchange, 'topic', { durable: true })
    await publishChannel.assertExchange(this.deadLetterExchange, 'fanout', { durable: true })
    await publishChannel.assertQueue(deadLetterQueue, { durable: true })
    await publishChannel.bindQueue(deadLetterQueue, this.deadLetterExchange, '')

    if (this.consumer) {
      const { queue, bindings, onMessage, prefetch = 10 } = this.consumer
      const channel = await model.createChannel()
      channel.on('error', error => console.warn(`[amq] consumer channel error: ${error.message}`))

      await channel.prefetch(prefetch)
      await channel.assertQueue(queue, { durable: true, deadLetterExchange: this.deadLetterExchange })
      for (const pattern of bindings) {
        await channel.bindQueue(queue, exchange, pattern)
      }
      await channel.consume(queue, message => this.handleDelivery(channel, message, onMessage))
      console.log(`[amq] consuming "${queue}" (${bindings.join(', ')})`)
    }

    this.publishChannel = publishChannel
    this.connected = true
    this.emit('ready')
  }

  async handleDelivery (channel, message, onMessage) {
    // null надходить, якщо брокер скасував споживача (наприклад, чергу видалено)
    if (!message) return

    const { routingKey, redelivered } = message.fields
    let event
    try {
      event = JSON.parse(message.content.toString('utf8'))
    } catch (error) {
      console.error(`[amq] malformed message with key "${routingKey}" moved to dead letters`)
      this.settle(channel, () => channel.nack(message, false, false))
      return
    }

    try {
      await onMessage(event, { routingKey, redelivered })
      this.settle(channel, () => channel.ack(message))
    } catch (error) {
      // Перша невдача — повертаємо повідомлення в чергу, повторна — у dead letters
      const requeue = !redelivered
      console.error(`[amq] handling "${routingKey}" failed (${requeue ? 'requeued' : 'dead-lettered'}): ${error.message}`)
      this.settle(channel, () => channel.nack(message, false, requeue))
    }
  }

  settle (channel, action) {
    try {
      action()
    } catch (error) {
      // Канал закрився під час обробки — брокер сам повторно доставить повідомлення
      console.warn(`[amq] could not settle message: ${error.message}`)
    }
  }

  /**
   * Публікує пакет подій і чекає підтвердження (publisher confirms) від брокера.
   * @param {{ routingKey: string, event: object }[]} messages
   */
  async publishBatch (messages) {
    const channel = this.publishChannel
    if (!channel) throw new Error('RabbitMQ is not connected')

    for (const { routingKey, event } of messages) {
      channel.publish(this.config.exchange, routingKey, Buffer.from(JSON.stringify(event)), {
        persistent: true,
        contentType: 'application/json',
        messageId: event.id,
        type: event.type,
        appId: this.serviceName,
        timestamp: Math.floor(Date.parse(event.occurredAt) / 1000)
      })
    }
    await channel.waitForConfirms()
  }

  async close () {
    if (!this.connection) return
    try {
      await this.connection.close()
    } catch (error) {
      console.warn(`[amq] close failed: ${error.message}`)
    }
    this.markDisconnected()
  }
}

module.exports = MessageBroker
