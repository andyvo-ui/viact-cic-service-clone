#!/usr/bin/env node

/**
 * Test script to send ScaffoldAlert (measurement) message to RabbitMQ
 *
 * Usage:
 *   node scripts/test-send-scaffold-measurement-message.js [single|multiple|all]
 *
 * Options:
 *   single    - Send single measurement (default)
 *   multiple   - Send multiple measurements as array
 *   all       - Send both single and multiple
 *
 * Examples:
 *   node scripts/test-send-scaffold-measurement-message.js single
 *   node scripts/test-send-scaffold-measurement-message.js multiple
 *   node scripts/test-send-scaffold-measurement-message.js all
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-scaffold-measurement-message.js
 *   ./scripts/test-send-scaffold-measurement-message.js single
 *
 * This script sends a test message in ScaffoldAlert format (which represents measurements)
 * to the RabbitMQ exchange with routing key: scaffold.measurements.created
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

// Routing key
const ROUTING_KEY = 'scaffold.measurements.created';

/**
 * Sample ScaffoldAlert data (from integration_scaffold_alerts table)
 * Note: This table actually stores measurements, not alerts
 *
 * Sample 1: Normal status
 * id: '04073018-6a52-447b-be9c-b5f3d1f5c89d'
 * company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a'
 * scaffold_device_id: '5ec18a25-288b-417e-a061-3e946750314f'
 * device_id: '34cdb08fab3a'
 * status: 'Normal'
 * angle_deviation: 5
 * normal_angle: 0
 * angle: 6
 * battery_percentage: 95
 * pressure: 1002
 * humidity: 85
 * temperature: 34
 * timestamp: '2025-10-01 10:25:30'
 */
const sampleMeasurement1 = {
  id: '04073018-6a52-447b-be9c-b5f3d1f5c89d',
  company_code: 'XPC',
  scaffold_device_id: '5ec18a25-288b-417e-a061-3e946750314f',
  device_id: '34cdb08fab3a',
  status: 'Normal',
  angle_deviation: 5,
  normal_angle: 0,
  angle: 6,
  battery_percentage: 95,
  pressure: 1002,
  humidity: 85,
  temperature: 34,
  timestamp: '2025-10-01T10:25:30.000Z',
  created_at: '2026-01-23T06:32:27.000Z',
  updated_at: '2026-01-23T06:32:27.000Z',
};

/**
 * Sample 2: P1 Alert status (critical angle)
 * id: '65020052-f968-4a88-bdff-38c67477fa90'
 * company_code: 'XPC'
 * scaffold_device_id: '5ec18a25-288b-417e-a061-3e946750314f'
 * device_id: '34cdb08fab3a'
 * status: 'P1 Alert'
 * angle_deviation: 5
 * normal_angle: 0
 * angle: 62
 * battery_percentage: 95
 * pressure: 1002
 * humidity: 85
 * temperature: 34
 * timestamp: '2024-10-01 10:25:30'
 */
const sampleMeasurement2 = {
  id: '65020052-f968-4a88-bdff-38c67477fa90',
  company_code: 'XPC',
  scaffold_device_id: '5ec18a25-288b-417e-a061-3e946750314f',
  device_id: '34cdb08fab3a',
  status: 'P1 Alert',
  angle_deviation: 5,
  normal_angle: 0,
  angle: 62,
  battery_percentage: 95,
  pressure: 1002,
  humidity: 85,
  temperature: 34,
  timestamp: '2024-10-01T10:25:30.000Z',
  created_at: '2026-01-21T08:24:55.000Z',
  updated_at: '2026-01-21T08:24:55.000Z',
};

/**
 * Send message to RabbitMQ exchange
 */
async function sendMessage(mode = 'single') {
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
    console.log(`Routing key: ${ROUTING_KEY}`);
    console.log(`Mode: ${mode}`);

    // Send messages based on mode
    if (mode === 'single' || mode === 'all') {
      // Send single measurement (Normal status) - only one message for "single" mode
      const message1 = JSON.stringify(sampleMeasurement1);
      const sent1 = channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEY,
        Buffer.from(message1),
        {
          persistent: true,
        },
      );

      if (sent1) {
        console.log(`✓ Single measurement (Normal) sent successfully`);
        console.log(`Message content:`, JSON.stringify(sampleMeasurement1, null, 2));
      } else {
        console.error('✗ Failed to send single measurement');
        process.exit(1);
      }

      // Only send second measurement if mode is "all"
      if (mode === 'all') {
        const message2 = JSON.stringify(sampleMeasurement2);
        const sent2 = channel.publish(
          FULL_EXCHANGE_NAME,
          ROUTING_KEY,
          Buffer.from(message2),
          {
            persistent: true,
          },
        );

        if (sent2) {
          console.log(`✓ Measurement 2 (P1 Alert) sent successfully`);
          console.log(`Message content:`, JSON.stringify(sampleMeasurement2, null, 2));
        } else {
          console.error('✗ Failed to send measurement 2');
        }
      }
    }

    if (mode === 'multiple' || mode === 'all') {
      // Send multiple measurements as array
      const multipleMeasurements = [sampleMeasurement1, sampleMeasurement2];
      const multipleMessage = JSON.stringify(multipleMeasurements);
      const sentMultiple = channel.publish(
        FULL_EXCHANGE_NAME,
        ROUTING_KEY,
        Buffer.from(multipleMessage),
        {
          persistent: true,
        },
      );

      if (sentMultiple) {
        console.log(
          `✓ Multiple measurements message sent successfully (${multipleMeasurements.length} measurements)`,
        );
      } else {
        console.error('✗ Failed to send multiple measurements message');
      }
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
    console.log(`Expected behavior:`);
    console.log(`  - Measurements should be mapped to CMP measurement format`);
    console.log(`  - Primary measurements: angle, angleDeviation`);
    console.log(`  - Additional measurements: battery, temperature, humidity, pressure, normalAngle`);
    console.log(`  - Additional properties: remark with status and deviation info`);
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

// Get mode from command line argument
const mode = process.argv[2] || 'single';

// Validate mode
const validModes = ['single', 'multiple', 'all'];
if (!validModes.includes(mode)) {
  console.error(`✗ Invalid mode: ${mode}`);
  console.error(`Valid modes: ${validModes.join(', ')}`);
  process.exit(1);
}

// Run the script
sendMessage(mode).catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

