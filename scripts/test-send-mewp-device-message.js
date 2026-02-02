#!/usr/bin/env node

/**
 * Test script to send MewpDevice message to RabbitMQ
 *
 * Usage:
 *   node scripts/test-send-mewp-device-message.js [action]
 *
 * Actions:
 *   create  - Send device create message (default)
 *   update  - Send device update message
 *   delete  - Send device delete message
 *   all     - Send all messages (create, update, delete)
 *
 * Examples:
 *   node scripts/test-send-mewp-device-message.js create
 *   node scripts/test-send-mewp-device-message.js update
 *   node scripts/test-send-mewp-device-message.js all
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-mewp-device-message.js
 *   ./scripts/test-send-mewp-device-message.js create
 *
 * This script sends a test message in MewpDevice format
 * to the RabbitMQ exchange with routing key: mewp.devices.created/updated/deleted
 *
 * Environment variables (from .env.development):
 *   - RABBITMQ_URL: Full RabbitMQ connection URL (optional)
 *   - RABBITMQ_HOST: RabbitMQ host (default: localhost)
 *   - RABBITMQ_PORT: RabbitMQ port (default: 5672)
 *   - RABBITMQ_USERNAME: RabbitMQ username (default: guest)
 *   - RABBITMQ_PASSWORD: RabbitMQ password (default: guest)
 *   - RABBITMQ_PREFIX: Exchange prefix (default: dev)
 *   - RABBITMQ_EXCHANGE_NAME: Exchange name (default: cic_sp.exchange)
 */

const amqp = require('amqplib');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const EXCHANGE_PREFIX = process.env.RABBITMQ_PREFIX || 'dev';
const EXCHANGE_NAME = process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange';
const FULL_EXCHANGE_NAME = `${EXCHANGE_PREFIX}.${EXCHANGE_NAME}`;

// Routing keys
const ROUTING_KEYS = {
  created: 'mewp.devices.created',
  updated: 'mewp.devices.updated',
  deleted: 'mewp.devices.deleted',
};

/**
 * Sample MewpDevice data
 * Based on CIC docs structure:
 * - category4S: "mewp"
 * - deviceProperties.deviceSn: Serial number
 * - deviceProperties.deviceName: Device name
 * - additionalProperties.remark: Additional notes
 */
const sampleDevice1 = {
  id: 'mewp-device-001',
  company_code: 'XPC',
  device_id: 'MEWP-001',
  name: 'MEWP Monitor 1',
  remark: 'In use',
};

const sampleDevice2 = {
  id: 'mewp-device-002',
  company_code: 'XPC',
  device_id: 'MEWP-002',
  name: 'MEWP Monitor 2.1',
  remark: 'Standby',
};

/**
 * Send message to RabbitMQ
 */
async function sendMessage(action) {
  let connection;
  try {
    console.log(`Connecting to RabbitMQ at ${RABBITMQ_URL.replace(/:[^:]*@/, ':****@')}...`);
    connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    // Assert exchange exists
    await channel.assertExchange(FULL_EXCHANGE_NAME, 'topic', {
      durable: true,
    });
    console.log(`Exchange "${FULL_EXCHANGE_NAME}" asserted`);

    // Map action to routing key
    const actionToRoutingKey = {
      create: 'created',
      update: 'updated',
      delete: 'deleted',
    };

    // Send message based on action
    if (action === 'all') {
      // Send create
      const createPayload = JSON.stringify([sampleDevice1]);
      channel.publish(FULL_EXCHANGE_NAME, ROUTING_KEYS.created, Buffer.from(createPayload), {
        persistent: true,
      });
      console.log(`✓ Published CREATE message to ${ROUTING_KEYS.created}`);
      console.log(`  Payload: ${createPayload}`);

      // Send update
      const updatePayload = JSON.stringify([sampleDevice2]);
      channel.publish(FULL_EXCHANGE_NAME, ROUTING_KEYS.updated, Buffer.from(updatePayload), {
        persistent: true,
      });
      console.log(`✓ Published UPDATE message to ${ROUTING_KEYS.updated}`);
      console.log(`  Payload: ${updatePayload}`);

      // Send delete
      const deletePayload = JSON.stringify([sampleDevice1]);
      channel.publish(FULL_EXCHANGE_NAME, ROUTING_KEYS.deleted, Buffer.from(deletePayload), {
        persistent: true,
      });
      console.log(`✓ Published DELETE message to ${ROUTING_KEYS.deleted}`);
      console.log(`  Payload: ${deletePayload}`);
    } else {
      // Validate action
      if (!actionToRoutingKey[action]) {
        throw new Error(`Invalid action: ${action}. Must be one of: create, update, delete, all`);
      }

      const routingKey = ROUTING_KEYS[actionToRoutingKey[action]];
      const payload = action === 'create' 
        ? JSON.stringify([sampleDevice1])
        : action === 'update'
        ? JSON.stringify([sampleDevice2])
        : JSON.stringify([sampleDevice1]);

      channel.publish(FULL_EXCHANGE_NAME, routingKey, Buffer.from(payload), {
        persistent: true,
      });
      console.log(`✓ Published ${action.toUpperCase()} message to ${routingKey}`);
      console.log(`  Payload: ${payload}`);
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 500));

    await channel.close();
    await connection.close();
    console.log('\n✓ Message(s) sent successfully!');
  } catch (error) {
    console.error('Error sending message:', error);
    if (connection) {
      await connection.close();
    }
    process.exit(1);
  }
}

// Main execution
const action = process.argv[2] || 'create';
console.log(`\n🚀 Sending MEWP device ${action} message...\n`);
sendMessage(action);

