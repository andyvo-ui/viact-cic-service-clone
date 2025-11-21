#!/usr/bin/env ts-node

/**
 * Test script to send SmartWatchEvent message to RabbitMQ
 *
 * Usage:
 *   ts-node scripts/test-send-measurement-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-measurement-message.ts
 *   ./scripts/test-send-measurement-message.ts
 *
 * This script sends a test message in SmartWatchEvent format (from ClickHouse)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.smart_watch.measurement.push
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
import { SmartWatchEvent } from '../src/modules/smart-watches/entities/smart-watch-event.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.smart_watch.measurement.push`;

/**
 * Sample SmartWatchEvent data (from ClickHouse format - real data)
 */
const sampleEvent: SmartWatchEvent = {
  id: 'd80a65bd-5626-4f8f-bbb8-28bef926ebc3',
  timestamp: '2025-11-19T08:53:41.000Z',
  sn: '868909075725666',
  company_code: 'STP1E',
  event: '',
  latitude: 22.50462,
  longitude: 114.07867,
  mode: null,
  rssi: null,
  battery: 100.0,
  heart_rate: null,
  temperature: null,
  blood_oxygen: null,
  blood_pressure_systolic: null,
  blood_pressure_diastolic: null,
  step_count: null,
  calorie: null,
  distance_travel: null,
  fatigue: null,
  on_body: null,
  watch_off: false,
  helmet_off: false,
  clock_in: false,
  health_abnormal: false,
  area_in: false,
  geo_fence: false,
  standstill: false,
  fall: false,
  sos: false,
  in_boundary: '[]',
  restricted_zones: '[]',
  safety_zones: "['earth_zone']",
  standstill_est_time: 0,
  location_id: '',
  worker_id: null,
  floor: 0,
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

    // Send single event
    const message = JSON.stringify(sampleEvent);
    const sent = channel.sendToQueue(QUEUE_NAME, Buffer.from(message), {
      persistent: true, // Message survives broker restart
    });

    if (sent) {
      console.log(`✓ Message sent successfully to queue: ${QUEUE_NAME}`);
      console.log(`Message content:`, JSON.stringify(sampleEvent, null, 2));
    } else {
      console.error('✗ Failed to send message (queue might be full)');
      process.exit(1);
    }

    // Optionally send multiple events (array format)
    const multipleEvents: SmartWatchEvent[] = [
      sampleEvent,
      {
        ...sampleEvent,
        id: 'd80a65bd-5626-4f8f-bbb8-28bef926ebc4',
        timestamp: '2025-11-19T08:54:41.000Z',
        sn: '868909075725667',
        battery: 95.0,
        heart_rate: 85.0,
        temperature: 37.5,
        rssi: 60.0,
      },
    ];

    const multipleMessage = JSON.stringify(multipleEvents);
    const sentMultiple = channel.sendToQueue(
      QUEUE_NAME,
      Buffer.from(multipleMessage),
      {
        persistent: true,
      },
    );

    if (sentMultiple) {
      console.log(
        `✓ Multiple events message sent successfully (${multipleEvents.length} events)`,
      );
    } else {
      console.error('✗ Failed to send multiple events message');
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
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

// Run the script
sendMessage().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
