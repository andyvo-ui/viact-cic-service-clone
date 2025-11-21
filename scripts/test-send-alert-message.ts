#!/usr/bin/env ts-node

/**
 * Test script to send SmartWatchAlertEvent message to RabbitMQ
 *
 * Usage:
 *   ts-node scripts/test-send-alert-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-alert-message.ts
 *   ./scripts/test-send-alert-message.ts
 *
 * This script sends a test message in SmartWatchAlertEvent format (from ClickHouse)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.smart_watch.alert.push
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
import { SmartWatchAlertEvent } from '../src/modules/smart-watches/entities/smart-watch-alert-event.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.smart_watch.alert.push`;

/**
 * Sample SmartWatchAlertEvent data (from ClickHouse format - real data)
 */
const sampleAlertEvent1: SmartWatchAlertEvent = {
  id: '2eac9f11-4201-41e1-b944-b1bfc45c8088',
  event_id: 'b53e6791-29c6-4ed5-b437-a555a378cb86',
  event_types: "['standstill']",
  trigger_time: '2025-11-19T08:51:41.000Z',
};

const sampleAlertEvent2: SmartWatchAlertEvent = {
  id: '8e80b902-3cc6-4585-929a-74b94dd9974d',
  event_id: '4dac8638-5b58-4cb3-a050-9376238e2797',
  event_types: "['low_battery']",
  trigger_time: '2025-11-19T08:17:11.000Z',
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

    // Send single alert event
    const message1 = JSON.stringify(sampleAlertEvent1);
    const sent1 = channel.sendToQueue(QUEUE_NAME, Buffer.from(message1), {
      persistent: true, // Message survives broker restart
    });

    if (sent1) {
      console.log(`✓ Message 1 sent successfully to queue: ${QUEUE_NAME}`);
      console.log(
        `Message content:`,
        JSON.stringify(sampleAlertEvent1, null, 2),
      );
    } else {
      console.error('✗ Failed to send message 1 (queue might be full)');
      process.exit(1);
    }

    // Send second alert event
    const message2 = JSON.stringify(sampleAlertEvent2);
    const sent2 = channel.sendToQueue(QUEUE_NAME, Buffer.from(message2), {
      persistent: true,
    });

    if (sent2) {
      console.log(`✓ Message 2 sent successfully to queue: ${QUEUE_NAME}`);
      console.log(
        `Message content:`,
        JSON.stringify(sampleAlertEvent2, null, 2),
      );
    } else {
      console.error('✗ Failed to send message 2');
    }

    // Optionally send multiple events (array format)
    const multipleEvents: SmartWatchAlertEvent[] = [
      sampleAlertEvent1,
      sampleAlertEvent2,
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
