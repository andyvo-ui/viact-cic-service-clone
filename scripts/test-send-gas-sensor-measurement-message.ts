#!/usr/bin/env ts-node

/**
 * Test script to send GasMeterEvent measurement message to RabbitMQ
 *
 * Usage:
 *   npx ts-node scripts/test-send-gas-sensor-measurement-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-gas-sensor-measurement-message.ts
 *   ./scripts/test-send-gas-sensor-measurement-message.ts
 *
 * This script sends a test message in GasMeterEvent format (from ClickHouse gas_meter_events table)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.gas_sensor.measurement.push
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
import { GasMeterEvent } from '../src/modules/gas-sensors/entities/gas-meter-event.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.gas_sensor.measurement.push`;

/**
 * Sample GasMeterEvent data (from ClickHouse gas_meter_events table)
 *
 * Data format from user:
 * {
 *   "id": "74298ceb-22de-4b56-8b2b-68bde1a2685b",
 *   "date_last_seen_utc": "2025-11-20T11:00:05.000Z",
 *   "sn": "0813163497",
 *   "company_code": "demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a",
 *   "h2s_reading": 22.0,
 *   "co_reading": 0.0,
 *   ...
 * }
 */
const sampleEvent: GasMeterEvent = {
  id: '74298ceb-22de-4b56-8b2b-68bde1a2685b',
  date_last_seen_utc: '2025-11-20T11:00:05.000Z',
  sn: '0813163497',
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  h2s_reading: 22.0,
  co_reading: 0.0,
  o2_reading: 20.9,
  lel_reading: 0.0,
  ch4_reading: 0.0,
  co2_reading: 400.0,
  pm25_reading: 15.0,
  temperature_reading: 25.5,
  ch2o_reading: 0,
  humidity_reading: 65,
  so2_reading: 0.0,
  latitude: 22.50462,
  longitude: 114.07867,
  offline_reading: 0, // 0 = online
  source: '',
  lel_m_reading: null,
};

/**
 * Sample event with some null readings
 */
const sampleEventPartial: GasMeterEvent = {
  id: 'a1b2c3d4-5678-90ab-cdef-1234567890ab',
  date_last_seen_utc: '2025-11-20T12:30:00.000Z',
  sn: '0813163498',
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  h2s_reading: 5.5,
  co_reading: null,
  o2_reading: 19.5,
  lel_reading: null,
  ch4_reading: null,
  co2_reading: null,
  pm25_reading: 25.0,
  temperature_reading: 28.0,
  ch2o_reading: 0,
  humidity_reading: 70,
  so2_reading: null,
  latitude: 0,
  longitude: 0, // No location
  offline_reading: 1, // 1 = offline
  source: '',
  lel_m_reading: null,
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

    // Send single event (full readings)
    const message = JSON.stringify(sampleEvent);
    const sent = channel.sendToQueue(QUEUE_NAME, Buffer.from(message), {
      persistent: true, // Message survives broker restart
    });

    if (sent) {
      console.log(
        `\n✓ Single event message sent successfully to queue: ${QUEUE_NAME}`,
      );
      console.log(`Event (Full Readings):`, JSON.stringify(sampleEvent, null, 2));
      console.log(`\nExpected measurements to be created:`);
      console.log(`  - h2s: 22.0 ppm`);
      console.log(`  - co: 0.0 ppm`);
      console.log(`  - o2: 20.9 %`);
      console.log(`  - lel: 0.0 %LEL`);
      console.log(`  - ch4: 0.0 %LEL`);
      console.log(`  - co2: 400.0 ppm`);
      console.log(`  - pm25: 15.0 µg/m³`);
      console.log(`  - temperature: 25.5 °C`);
      console.log(`  - Humidity: 65 %`);
      console.log(`  - onlineStatus: yes`);
      console.log(`  - location: 114.07867,22.50462 °`);
    } else {
      console.error('✗ Failed to send message (queue might be full)');
      process.exit(1);
    }

    // Send multiple events (array format)
    const multipleEvents: GasMeterEvent[] = [sampleEvent, sampleEventPartial];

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
        `\n✓ Multiple events message sent successfully (${multipleEvents.length} events)`,
      );
      console.log('Events sent:');
      multipleEvents.forEach((event, index) => {
        console.log(
          `  ${index + 1}. ${event.sn} - h2s: ${event.h2s_reading}, o2: ${event.o2_reading}, offline: ${event.offline_reading}`,
        );
      });
    } else {
      console.error('✗ Failed to send multiple events message');
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
    console.log(
      `\nExpected CMP API endpoint: POST /api/v1.0.0/measurementTypes/Confined_Space/measurements`,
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

