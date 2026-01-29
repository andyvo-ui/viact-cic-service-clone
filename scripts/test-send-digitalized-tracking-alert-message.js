#!/usr/bin/env node

/**
 * Test script to simulate RabbitMQ messages for Digitalized Tracking System Alert Push
 * 
 * Flow:
 * 1. Publish message to RabbitMQ exchange with routing key
 * 2. DigitalizedTrackingPushService.handleAlertCreate/Update receives message
 * 3. Parse InventoryReminder[] from message
 * 4. Map to McpAlert using PlantToolAlertMapper
 * 5. Push to MCP API via McpService
 * 
 * Usage:
 *   node scripts/test-send-digitalized-tracking-alert-message.js [create|update]
 * 
 * Example:
 *   node scripts/test-send-digitalized-tracking-alert-message.js create
 */

const amqp = require('amqplib');
require('dotenv').config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const EXCHANGE_PREFIX = process.env.RABBITMQ_PREFIX || 'dev';
const EXCHANGE_NAME = process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange';
const FULL_EXCHANGE_NAME = `${EXCHANGE_PREFIX}.${EXCHANGE_NAME}`;

// Routing keys
const ROUTING_KEYS = {
  created: 'digitalized_tracking_system.alerts.created',
  updated: 'digitalized_tracking_system.alerts.updated',
};

/**
 * Sample InventoryReminder objects
 * These should match the structure expected by PlantToolAlertMapper
 * Data copied from dev database
 */
const sampleReminder1 = {
  id: '2c0839b4-1224-4898-8cd1-b2a17a1a99zz',
  inventoryId: '2d8a0cdb-4136-4b09-b6d7-9e7926f01743',
  time: 1, // '1' in DB -> 1 (number)
  type: 'hour', // 'hour' in DB
  is_sent: false, // '0' in DB -> false (boolean)
  created_at: '2026-01-19T06:32:54.000Z', // '2026-01-19 06:32:54' -> ISO format
  updated_at: '2026-01-19T06:32:54.000Z', // '2026-01-19 06:32:54' -> ISO format
};

const sampleReminder2 = {
  id: 'afbf258d-2722-449c-b69a-5eaf52c847zz',
  inventoryId: '2d8a0cdb-4136-4b09-b6d7-9e7926f01743',
  time: 1, // '1' in DB -> 1 (number)
  type: 'day', // 'day' in DB
  is_sent: false, // '0' in DB -> false (boolean)
  created_at: '2024-07-26T03:38:03.000Z', // '2024-07-26 03:38:03' -> ISO format
  updated_at: '2024-07-26T03:38:03.000Z', // '2024-07-26 03:38:03' -> ISO format
};

/**
 * Send message to RabbitMQ exchange
 */
async function sendMessage(action = 'create') {
  let connection = null;
  let channel = null;

  try {
    console.log(
      `\n🔌 Connecting to RabbitMQ: ${RABBITMQ_URL.replace(/:[^:]*@/, ':****@')}`,
    );
    connection = await amqp.connect(RABBITMQ_URL);

    if (!connection) {
      throw new Error('Failed to establish connection to RabbitMQ');
    }

    channel = await connection.createChannel();

    if (!channel) {
      throw new Error('Failed to create channel');
    }

    // Assert exchange exists
    await channel.assertExchange(FULL_EXCHANGE_NAME, 'topic', {
      durable: true,
    });

    console.log(`✅ Exchange asserted: ${FULL_EXCHANGE_NAME}`);

    // Select routing key based on action
    // Map action names: create -> created, update -> updated
    const actionMap = {
      create: 'created',
      update: 'updated',
    };
    const mappedAction = actionMap[action] || 'created';
    const routingKey = ROUTING_KEYS[mappedAction] || ROUTING_KEYS.created;
    console.log(`📤 Routing key: ${routingKey}`);

    // Prepare message payload (array of InventoryReminder objects)
    const reminders = [sampleReminder1, sampleReminder2];
    const message = JSON.stringify(reminders);

    console.log(`\n📦 Message payload (${reminders.length} reminder items):`);
    console.log(JSON.stringify(reminders, null, 2));

    // Publish message
    const sent = channel.publish(
      FULL_EXCHANGE_NAME,
      routingKey,
      Buffer.from(message),
      {
        persistent: true, // Message survives broker restart
      },
    );

    if (sent) {
      console.log(`\n✅ Message sent successfully!`);
      console.log(`   Exchange: ${FULL_EXCHANGE_NAME}`);
      console.log(`   Routing Key: ${routingKey}`);
      console.log(`   Action: ${action}`);
      console.log(`   Reminder Count: ${reminders.length}`);
    } else {
      console.error('\n❌ Failed to send message (exchange might be full)');
      process.exit(1);
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 500));

    console.log('\n✨ Done! Check your application logs to see if the message was processed.');
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  } finally {
    if (channel) {
      await channel.close();
    }
    if (connection) {
      await connection.close();
    }
  }
}

// Main execution
const action = process.argv[2] || 'create';

if (!['create', 'update'].includes(action)) {
  console.error(
    `❌ Invalid action: ${action}. Must be one of: create, update`,
  );
  process.exit(1);
}

console.log(`\n🚀 Testing Digitalized Tracking System Alert Push`);
console.log(`   Action: ${action.toUpperCase()}`);

sendMessage(action)
  .then(() => {
    console.log('\n✅ Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error);
    process.exit(1);
  });

