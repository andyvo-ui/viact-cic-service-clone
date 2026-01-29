#!/usr/bin/env node

/**
 * Test script to simulate RabbitMQ messages for Digitalized Tracking System Alert Push
 * 
 * Flow:
 * 1. Publish message to RabbitMQ exchange with routing key
 * 2. DigitalizedTrackingPushService.handleAlertCreate/Update receives message
 * 3. Parse InventoryAlert[] from message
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
 * Sample InventoryAlert objects
 * These should match the structure expected by PlantToolAlertMapper
 * Based on inventory_alerts table schema
 */
const sampleAlert1 = {
  id: '2c0839b4-1224-4898-8cd1-b2a17a1a99',
  inventoryId: 'fc0535f1-c68b-4931-890a-b5b6c636a165',
  reminderId: null, // Optional: reference to InventoryReminder if exists
  alert_type: 'reminder', // 'reminder' or 'expired'
  title: 'ShenLong17 check reminder',
  message: 'Check reminders for ShenLong17',
  company_code: 'XPC',
  equipmentId: 'ShenLong17',
  category: 'forklift',
  status: 'Checking Required', // INVENTORY_STATUS enum: 'Checking Required', 'Checking', 'Checked', 'Expired', 'Lost'
  reminder_time: 1, // Optional: reminder time value
  reminder_type: 'hour', // Optional: 'hour', 'day', 'week', 'month'
  cert_from: '2024-01-01T00:00:00.000Z',
  cert_to: '2025-12-31T23:59:59.000Z',
  created_at: '2026-01-19T06:32:54.000Z',
  updated_at: '2026-01-19T06:32:54.000Z',
};

const sampleAlert2 = {
  id: 'afbf258d-2722-449c-b69a-5eaf52c847',
  inventoryId: 'fc0535f1-c68b-4931-890a-b5b6c636a165',
  reminderId: null,
  alert_type: 'expired', // Certificate expiration
  title: 'ShenLong17 was expired',
  message: 'Certificate Expiration for ShenLong17',
  company_code: 'XPC',
  equipmentId: 'ShenLong17',
  category: 'forklift',
  status: 'Expired', // INVENTORY_STATUS enum: 'Checking Required', 'Checking', 'Checked', 'Expired', 'Lost'
  reminder_time: null,
  reminder_type: null,
  cert_from: '2023-01-01T00:00:00.000Z',
  cert_to: '2024-12-31T23:59:59.000Z', // Already expired
  created_at: '2024-07-26T03:38:03.000Z',
  updated_at: '2024-07-26T03:38:03.000Z',
};

// Sample alert for failure-inspect-on-time (reminder type but overdue)
const sampleAlert3 = {
  id: 'failure-inspect-alert-0',
  inventoryId: 'fc0535f1-c68b-4931-890a-b5b6c636a165',
  reminderId: null,
  alert_type: 'reminder', // Will be mapped to 'failure-inspect-on-time' because cert_to is expired
  title: 'ShenLong17 failure to inspect',
  message: 'Failure to inspect within the prescribed time limit for ShenLong17',
  company_code: 'XPC',
  equipmentId: 'ShenLong17',
  category: 'forklift',
  status: 'Expired', // INVENTORY_STATUS enum: 'Checking Required', 'Checking', 'Checked', 'Expired', 'Lost'
  reminder_time: 1,
  reminder_type: 'day',
  cert_from: '2023-01-01T00:00:00.000Z',
  cert_to: '2024-01-01T00:00:00.000Z', // Expired (past date)
  created_at: '2024-07-26T03:38:03.000Z',
  updated_at: '2024-07-26T03:38:03.000Z',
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

    // Prepare message payload (array of InventoryAlert objects)
    // sampleAlert1: reminder -> check-reminders (not overdue)
    // sampleAlert2: expired -> certificate-expiration
    // sampleAlert3: reminder -> failure-inspect-on-time (overdue)
    const alerts = [sampleAlert1, sampleAlert2, sampleAlert3];
    const message = JSON.stringify(alerts);

    console.log(`\n📦 Message payload (${alerts.length} alert items):`);
    console.log(JSON.stringify(alerts, null, 2));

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
      console.log(`   Alert Count: ${alerts.length}`);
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

