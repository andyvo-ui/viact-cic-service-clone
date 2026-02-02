#!/usr/bin/env node

/**
 * Test script to send MewpAlert message to RabbitMQ
 *
 * Usage:
 *   node scripts/test-send-mewp-alert-message.js [action]
 *
 * Actions:
 *   create  - Send alert create message (default)
 *   update  - Send alert update message
 *   all     - Send all messages (create, update)
 *
 * Examples:
 *   node scripts/test-send-mewp-alert-message.js create
 *   node scripts/test-send-mewp-alert-message.js update
 *   node scripts/test-send-mewp-alert-message.js all
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-mewp-alert-message.js
 *   ./scripts/test-send-mewp-alert-message.js create
 *
 * This script sends a test message in MewpAlert format
 * to the RabbitMQ exchange with routing key: mewp.alerts.created/updated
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
const { v4: uuidv4 } = require('uuid');

// Alert level enum values
const MewpAlertLevel = {
  NOTIFICATION: 0,
  MAJOR: 1,
  CRITICAL: 2,
};

// Alert status enum values
const MewpAlertStatus = {
  UNPROCESSED: 0,
  PROCESSING: 1,
  PROCESSED: 2,
};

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
  created: 'mewp.alerts.created',
  updated: 'mewp.alerts.updated',
};

/**
 * Sample MewpAlert data
 * Based on CIC docs structure and entity fields
 * Note: mewp_id should reference an existing device in mewp_devices table
 */
const sampleAlert1 = {
  id: uuidv4(),
  company_code: 'XPC',
  device_id: 'MEWP-001',
  mewp_id: 'jfkadjflkasjdflkajdsflkj', // Should match an existing device id
  type: 'low-battery',
  level: MewpAlertLevel.NOTIFICATION,
  status: MewpAlertStatus.UNPROCESSED,
  message: 'Low battery',
  timestamp: new Date().toISOString(),
  notify_recipient_name: 'Mike',
  notify_recipient_phone: '65460369',
};

const sampleAlert2 = {
  id: uuidv4(),
  company_code: 'XPC',
  device_id: 'MEWP-001',
  mewp_id: 'jfkadjflkasjdflkajdsflkj',
  type: 'obstacles',
  level: MewpAlertLevel.MAJOR,
  status: MewpAlertStatus.UNPROCESSED,
  message: 'Any obstacles around and above the MEWP',
  timestamp: new Date().toISOString(),
  notify_recipient_name: 'John',
  notify_recipient_phone: '55557890',
};

const sampleAlert3 = {
  id: uuidv4(),
  company_code: 'XPC',
  device_id: 'MEWP-002',
  mewp_id: 'jfkadjflkasjdflkajdsflkj',
  type: 'stop-at-top',
  level: MewpAlertLevel.CRITICAL,
  status: MewpAlertStatus.UNPROCESSED,
  message: 'Stop at top',
  timestamp: new Date().toISOString(),
  notify_recipient_name: 'N/A',
  notify_recipient_phone: 'N/A',
};

/**
 * Send message to RabbitMQ
 */
async function sendMessage(action) {
  let connection;
  try {
    console.log(
      `Connecting to RabbitMQ at ${RABBITMQ_URL.replace(/:[^:]*@/, ':****@')}...`,
    );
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
    };

    // Send message based on action
    if (action === 'all') {
      // Send create
      const createPayload = JSON.stringify([sampleAlert1]);
      channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEYS.created,
        Buffer.from(createPayload),
        {
          persistent: true,
        },
      );
      console.log(`✓ Published CREATE message to ${ROUTING_KEYS.created}`);
      console.log(`  Payload: ${createPayload}`);

      // Send update
      const updatePayload = JSON.stringify([sampleAlert2]);
      channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEYS.updated,
        Buffer.from(updatePayload),
        {
          persistent: true,
        },
      );
      console.log(`✓ Published UPDATE message to ${ROUTING_KEYS.updated}`);
      console.log(`  Payload: ${updatePayload}`);
    } else {
      // Validate action
      if (!actionToRoutingKey[action]) {
        throw new Error(
          `Invalid action: ${action}. Must be one of: create, update, all`,
        );
      }

      const routingKey = ROUTING_KEYS[actionToRoutingKey[action]];
      const payload =
        action === 'create'
          ? JSON.stringify([sampleAlert1])
          : JSON.stringify([sampleAlert2]);

      channel.publish(FULL_EXCHANGE_NAME, routingKey, Buffer.from(payload), {
        persistent: true,
      });
      console.log(
        `✓ Published ${action.toUpperCase()} message to ${routingKey}`,
      );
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
console.log(`\n🚀 Sending MEWP alert ${action} message...\n`);
sendMessage(action);
