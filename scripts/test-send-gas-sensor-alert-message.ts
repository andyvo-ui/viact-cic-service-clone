#!/usr/bin/env ts-node

/**
 * Test script to send GasMeterAlertEvent message to RabbitMQ
 *
 * Usage:
 *   npx ts-node scripts/test-send-gas-sensor-alert-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-gas-sensor-alert-message.ts
 *   ./scripts/test-send-gas-sensor-alert-message.ts
 *
 * This script sends a test message in GasMeterAlertEvent format (from ClickHouse gas_meter_alert_events table)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.gas_sensor.alert.push
 *
 * The service will join with gas_meter_events table using event_id to get device info.
 *
 * Environment variables (from .env.development):
 *   - RABBITMQ_URL: Full RabbitMQ connection URL (optional)
 *   - RABBITMQ_HOST: RabbitMQ host (default: localhost)
 *   - RABBITMQ_PORT: RabbitMQ port (default: 5672)
 *   - RABBITMQ_USERNAME: RabbitMQ username (default: guest)
 *   - RABBITMQ_PASSWORD: RabbitMQ password (default: guest)
 *   - RABBITMQ_QUEUE_PREFIX: Queue name prefix (default: local)
 */

import * as amqp from 'amqplib';
import * as dotenv from 'dotenv';
import { GasMeterAlertEvent } from '../src/modules/gas-sensors/entities/gas-meter-alert-event.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.gas_sensor.alert.push`;

/**
 * Sample GasMeterAlertEvent data (from ClickHouse gas_meter_alert_events table)
 *
 * Data format from user:
 * {
 *   "id": "d8a94357-0861-47e4-ba36-4a2d9fe644da",
 *   "event_id": "30a8e99d-a50b-4fec-b758-16b04f6da41f",
 *   "messages": "['h2s']",
 *   "company_code": "demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a",
 *   "created_at": "2025-11-20T11:10:40.000Z",
 *   "updated_at": "2025-11-20T11:10:40.000Z",
 *   "break_rule_operator": "greaterThan",
 *   "break_rule_value": 22.0,
 *   "level": "1",
 *   "source": ""
 * }
 *
 * Note: The service will query ClickHouse to join with gas_meter_events using event_id
 */
const sampleAlert: GasMeterAlertEvent = {
  id: 'd8a94357-0861-47e4-ba36-4a2d9fe644da',
  event_id: '30a8e99d-a50b-4fec-b758-16b04f6da41f',
  messages: "['h2s']",
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  created_at: '2025-11-20T11:10:40.000Z',
  updated_at: '2025-11-20T11:10:40.000Z',
  break_rule_operator: 'greaterThan',
  break_rule_value: 22.0,
  level: '1', // Level 1 = Major
  source: '',
};

/**
 * Sample O2 alert (lessThan operator)
 */
const sampleAlertO2: GasMeterAlertEvent = {
  id: 'a1b2c3d4-5678-90ab-cdef-alert-o2-001',
  event_id: '74298ceb-22de-4b56-8b2b-68bde1a2685b', // Use an existing event_id
  messages: "['o2']",
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  created_at: '2025-11-20T12:00:00.000Z',
  updated_at: '2025-11-20T12:00:00.000Z',
  break_rule_operator: 'lessThan',
  break_rule_value: 19.5,
  level: '2', // Level 2 = Critical
  source: '',
};

/**
 * Sample PM25 alert
 */
const sampleAlertPM25: GasMeterAlertEvent = {
  id: 'b2c3d4e5-6789-01ab-cdef-alert-pm25-001',
  event_id: '74298ceb-22de-4b56-8b2b-68bde1a2685b',
  messages: "['pm25']",
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  created_at: '2025-11-20T13:00:00.000Z',
  updated_at: '2025-11-20T13:00:00.000Z',
  break_rule_operator: 'greaterThan',
  break_rule_value: 50.0,
  level: '1',
  source: '',
};

/**
 * Send message to RabbitMQ
 */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
async function sendMessage(): Promise<void> {
  // Using any type to work around amqplib type issues
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let connection: any = null;
  let channel: amqp.Channel | null = null;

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

    // Assert queue exists
    await channel.assertQueue(QUEUE_NAME, {
      durable: true, // Queue survives broker restart
    });

    console.log(`Queue asserted: ${QUEUE_NAME}`);

    // Send single alert (H2S)
    const message = JSON.stringify(sampleAlert);
    const sent = channel.sendToQueue(QUEUE_NAME, Buffer.from(message), {
      persistent: true, // Message survives broker restart
    });

    if (sent) {
      console.log(
        `\n✓ Single alert message sent successfully to queue: ${QUEUE_NAME}`,
      );
      console.log(`Alert (H2S - Level 1 Major):`, JSON.stringify(sampleAlert, null, 2));
      console.log(`\nExpected mapping:`);
      console.log(`  - alertId: ${sampleAlert.id}`);
      console.log(`  - alertType: 10 (H2S_ALERT)`);
      console.log(`  - alertLevel: 1 (Major)`);
      console.log(`  - alertMessage: { en-HK: "H2S Alert", zh-HK: "硫化氫警報", zh-CN: "硫化氢警报" }`);
      console.log(`  - thresholdMax: ${sampleAlert.break_rule_value} (greaterThan)`);
      console.log(`  - thresholdMin: 0`);
    } else {
      console.error('✗ Failed to send message (queue might be full)');
      process.exit(1);
    }

    // Send multiple alerts (array format)
    const multipleAlerts: GasMeterAlertEvent[] = [
      sampleAlert,
      sampleAlertO2,
      sampleAlertPM25,
    ];

    const multipleMessage = JSON.stringify(multipleAlerts);
    const sentMultiple = channel.sendToQueue(
      QUEUE_NAME,
      Buffer.from(multipleMessage),
      {
        persistent: true,
      },
    );

    if (sentMultiple) {
      console.log(
        `\n✓ Multiple alerts message sent successfully (${multipleAlerts.length} alerts)`,
      );
      console.log('Alerts sent:');
      multipleAlerts.forEach((alert, index) => {
        console.log(
          `  ${index + 1}. ${alert.id.substring(0, 8)}... - type: ${alert.messages}, level: ${alert.level}, operator: ${alert.break_rule_operator}`,
        );
      });
    } else {
      console.error('✗ Failed to send multiple alerts message');
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
    console.log(
      `\nExpected CMP API endpoint: POST /api/v1.0.0/measurementTypes/Confined_Space/alerts`,
    );
    console.log(
      `\nNote: The service will query ClickHouse to join gas_meter_events using event_id to get device info.`,
    );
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
    console.log('\nConnection closed');
  }
}

// Run the script
sendMessage().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

