#!/usr/bin/env node

/**
 * Test script to simulate RabbitMQ messages for Digitalized Tracking System Software Push
 * 
 * Flow:
 * 1. Publish message to RabbitMQ exchange with routing key
 * 2. DigitalizedTrackingPushService.handleSoftwareCreate/Update/Delete receives message
 * 3. Parse Inventory[] from message
 * 4. Map to McpSoftware using PlantToolSoftwareMapper
 * 5. Push to MCP API via McpService
 * 
 * Usage:
 *   node scripts/test-send-digitalized-tracking-software-message.js [create|update|delete]
 * 
 * Example:
 *   node scripts/test-send-digitalized-tracking-software-message.js create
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
  created: 'digitalized_tracking_system.softwares.created',
  updated: 'digitalized_tracking_system.softwares.updated',
  deleted: 'digitalized_tracking_system.softwares.deleted',
};

/**
 * Sample Inventory objects
 * These should match the structure expected by PlantToolSoftwareMapper
 * Data copied from dev database
 */
const sampleInventory1 = {
  id: '2d8a0cdb-4136-4b09-b6d7-9e7926f01743',
  equipmentId: 'ShenLong',
  company_code: 'XPC',
  status: 'Expired',
  category: 'Shen',
  examination: 'ShenLong',
  document_ids: '["8fc0697b-6287-4c87-b782-fd73ff9ec0c9"]', // JSON string as stored in DB
  cert_from: '2026-01-13T04:15:00.000Z',
  cert_to: '2026-01-13T04:15:00.000Z',
  last_maintenance_date: '2026-01-14T04:15:05.000Z',
  enable_reminder: true, // '1' in DB -> true
  longitude: null,
  latitude: null,
  created_at: '2026-01-14T04:16:22.000Z',
  updated_at: '2026-01-19T07:09:53.000Z',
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
    // Map action names: create -> created, update -> updated, delete -> deleted
    const actionMap = {
      create: 'created',
      update: 'updated',
      delete: 'deleted',
    };
    const mappedAction = actionMap[action] || 'created';
    const routingKey = ROUTING_KEYS[mappedAction] || ROUTING_KEYS.created;
    console.log(`📤 Routing key: ${routingKey}`);

    // Prepare message payload (array of Inventory objects)
    const inventories = [sampleInventory1];
    const message = JSON.stringify(inventories);

    console.log(`\n📦 Message payload (${inventories.length} inventory items):`);
    console.log(JSON.stringify(inventories, null, 2));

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
      console.log(`   Inventory Count: ${inventories.length}`);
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

if (!['create', 'update', 'delete'].includes(action)) {
  console.error(
    `❌ Invalid action: ${action}. Must be one of: create, update, delete`,
  );
  process.exit(1);
}

console.log(`\n🚀 Testing Digitalized Tracking System Software Push`);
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

