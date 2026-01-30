#!/usr/bin/env node

/**
 * Test script to send ScaffoldDevice message to RabbitMQ
 *
 * Usage:
 *   node scripts/test-send-scaffold-device-message.js [action]
 *
 * Actions:
 *   create  - Send device create message (default)
 *   update  - Send device update message
 *   delete  - Send device delete message
 *   all     - Send all messages (create, update, delete)
 *
 * Examples:
 *   node scripts/test-send-scaffold-device-message.js create
 *   node scripts/test-send-scaffold-device-message.js update
 *   node scripts/test-send-scaffold-device-message.js all
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-scaffold-device-message.js
 *   ./scripts/test-send-scaffold-device-message.js create
 *
 * This script sends a test message in ScaffoldDevice format
 * to the RabbitMQ exchange with routing key: scaffold.devices.created/updated/deleted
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
  created: 'scaffold.devices.created',
  updated: 'scaffold.devices.updated',
  deleted: 'scaffold.devices.deleted',
};

/**
 * Sample ScaffoldDevice data (from integration_scaffold_devices table)
 * Based on real data:
 * id: '5ec18a25-288b-417e-a061-3e946750314f'
 * company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a'
 * device_id: '34cdb08fab3a'
 * status: 'Normal'
 * location: '1號連牆器'
 * sensor_number: 1
 * battery_percentage: 95
 * temperature: 34
 * humidity: 85
 * air_pressure: 1002
 * latest_inclination: 6
 * normal_inclination: 0
 * deviation: 5
 * last_data_timestamp: '2025-10-01 10:25:30'
 * name: null
 */
const sampleDevice = {
  id: '5ec18a25-288b-417e-a061-3e946750314f',
  company_code: 'XPC',
  device_id: '34cdb08fab3a',
  status: 'Normal',
  location: '1號連牆器',
  sensor_number: 1,
  battery_percentage: 95,
  temperature: 34,
  humidity: 85,
  air_pressure: 1002,
  latest_inclination: 6,
  normal_inclination: 0,
  deviation: 5,
  last_data_timestamp: '2025-10-01T10:25:30.000Z',
  name: null,
  created_at: '2025-07-02T05:35:04.000Z',
  updated_at: '2026-01-23T06:32:27.000Z',
};

/**
 * Send message to RabbitMQ exchange
 */
async function sendMessage(action = 'create') {
  let connection = null;
  let channel = null;

  try {
    console.log(
      `Connecting to RabbitMQ: ${RABBITMQ_URL.replace(/:[^:]*@/, ':****@')}`,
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
      durable: true, // Exchange survives broker restart
    });

    console.log(`Exchange asserted: ${FULL_EXCHANGE_NAME}`);
    console.log(`Action: ${action}`);

    // Send messages based on action
    if (action === 'create' || action === 'all') {
      const message1 = JSON.stringify([sampleDevice]);
      const sent1 = channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEYS.created,
        Buffer.from(message1),
        {
          persistent: true,
        },
      );

      if (sent1) {
        console.log(`✓ Device create message sent successfully`);
        console.log(`Routing key: ${ROUTING_KEYS.created}`);
        console.log(`Message content:`, JSON.stringify(sampleDevice, null, 2));
      } else {
        console.error('✗ Failed to send device create message');
        process.exit(1);
      }
    }

    if (action === 'update' || action === 'all') {
      const updatedDevice = {
        ...sampleDevice,
        status: 'P4 Alert',
        battery_percentage: 80,
        temperature: 35,
      };
      const message2 = JSON.stringify([updatedDevice]);
      const sent2 = channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEYS.updated,
        Buffer.from(message2),
        {
          persistent: true,
        },
      );

      if (sent2) {
        console.log(`✓ Device update message sent successfully`);
        console.log(`Routing key: ${ROUTING_KEYS.updated}`);
        console.log(`Message content:`, JSON.stringify(updatedDevice, null, 2));
      } else {
        console.error('✗ Failed to send device update message');
      }
    }

    if (action === 'delete' || action === 'all') {
      const deleteMessage = JSON.stringify([sampleDevice]);
      const sent3 = channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEYS.deleted,
        Buffer.from(deleteMessage),
        {
          persistent: true,
        },
      );

      if (sent3) {
        console.log(`✓ Device delete message sent successfully`);
        console.log(`Routing key: ${ROUTING_KEYS.deleted}`);
        console.log(`Message content:`, JSON.stringify(sampleDevice, null, 2));
      } else {
        console.error('✗ Failed to send device delete message');
      }
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
    console.log(`Expected behavior:`);
    console.log(`  - Device should be mapped to CMP device format`);
    console.log(`  - device_id should be encoded as deviceSn`);
    console.log(`  - company_code should be mapped to siteId`);
  } catch (error) {
    console.error('✗ Error sending message:', error);
    if (error instanceof Error) {
      console.error('Error details:', error.message);
      console.error('Stack:', error.stack);
    }
    process.exit(1);
  } finally {
    if (channel) {
      await channel.close();
    }
    if (connection) {
      await connection.close();
    }
    console.log('Connection closed');
  }
}

// Get action from command line argument
const action = process.argv[2] || 'create';

// Validate action
const validActions = ['create', 'update', 'delete', 'all'];
if (!validActions.includes(action)) {
  console.error(`✗ Invalid action: ${action}`);
  console.error(`Valid actions: ${validActions.join(', ')}`);
  process.exit(1);
}

// Run the script
sendMessage(action).catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

