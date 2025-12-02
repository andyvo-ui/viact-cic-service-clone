#!/usr/bin/env ts-node

/**
 * Test script to send SmartLockEvent message to RabbitMQ
 *
 * Usage:
 *   ts-node scripts/test-send-smart-lock-measurement-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-smart-lock-measurement-message.ts
 *   ./scripts/test-send-smart-lock-measurement-message.ts
 *
 * This script sends a test message in SmartLockEvent format (from smart_lock_event_logs table)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.smart_lock.measurement.push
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
import { SmartLockEvent } from '../src/modules/smart-locks/entities/smart-lock-event.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.smart_lock.measurement.push`;

/**
 * Sample SmartLockEvent data (from smart_lock_event_logs table - real data)
 * Based on example data:
 * id: '9745541e-6a90-408b-9408-e70edad78fb2'
 * asset_id: '791410000240'
 * company_code: 'ytph'
 * event_type: 'close_the_lock'
 * datetime: '2025-11-29 08:25:36'
 * longitude: '114.240268'
 * latitude: '22.298384'
 * speed: '1'
 * mileage: '3'
 * cells: '454,12,40301,25883474'
 * card: '' (empty)
 * password: '' (empty)
 */
const sampleEvent: SmartLockEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb2',
  asset_id: '791410000240',
  company_code: 'ytph',
  event_type: 'close_the_lock',
  unlock_type: undefined,
  datetime: '2025-11-29T08:25:36.000Z', // Converted to ISO format
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 1,
  mileage: 3,
  cells: '454,12,40301,25883474',
  card: null, // Empty string converted to null
  password: null, // Empty string converted to null
};

/**
 * Additional sample event for testing "open" event type
 */
const sampleEventOpen: SmartLockEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb3',
  asset_id: '791410000240',
  company_code: 'ytph',
  event_type: 'unlock',
  unlock_type: 'card_unlock',
  datetime: '2025-11-29T08:26:36.000Z',
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 0,
  mileage: 0,
  cells: '454,12,40301,25883474',
  card: 'operator001', // Operator name for metadata
  password: null,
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

    // Send single event (close event)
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

    // Send second event (open event with operator)
    const message2 = JSON.stringify(sampleEventOpen);
    const sent2 = channel.sendToQueue(QUEUE_NAME, Buffer.from(message2), {
      persistent: true,
    });

    if (sent2) {
      console.log(`✓ Second message (open event) sent successfully`);
      console.log(`Message content:`, JSON.stringify(sampleEventOpen, null, 2));
    } else {
      console.error('✗ Failed to send second message');
    }

    // Optionally send multiple events (array format)
    const multipleEvents: SmartLockEvent[] = [
      sampleEvent,
      sampleEventOpen,
      {
        ...sampleEvent,
        id: '9745541e-6a90-408b-9408-e70edad78fb4',
        event_type: 'unpack_door',
        datetime: '2025-11-29T08:27:36.000Z',
        card: 'operator002',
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
    console.log(`Expected behavior:`);
    console.log(
      `  - Event "close_the_lock" should map to measurement.value = "close"`,
    );
    console.log(`  - Event "unlock" should map to measurement.value = "open"`);
    console.log(`  - Event with card should have metadata.operatorName`);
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
