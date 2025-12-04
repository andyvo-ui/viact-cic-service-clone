#!/usr/bin/env ts-node

/**
 * Test script to send GasDevice message to RabbitMQ
 *
 * Usage:
 *   npx ts-node scripts/test-send-gas-sensor-device-message.ts
 *
 * Or make it executable and run directly:
 *   chmod +x scripts/test-send-gas-sensor-device-message.ts
 *   ./scripts/test-send-gas-sensor-device-message.ts
 *
 * This script sends a test message in GasDevice format (from MySQL gas_meter_devices table)
 * to the RabbitMQ queue: {RABBITMQ_QUEUE_PREFIX}.cic.gas_sensor.device.push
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
import { GasDeviceWithMapping } from '../src/modules/gas-sensors/entities/gas-device.interface';

// Load environment variables
dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.gas_sensor.device.push`;

/**
 * Sample GasDevice data (from MySQL gas_meter_devices table)
 *
 * Data format:
 * device_id, company_code, alias, name, created_at, updated_at
 * '0813163497', 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a', 'Test17042024_xsz ', 'Test17042024 ', '0000-00-00 00:00:00', '2024-08-02 05:00:07'
 */
const sampleDevice: GasDeviceWithMapping = {
  device_id: '0813163497',
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  alias: 'Test17042024_xsz',
  name: 'Test17042024',
  created_at: '2024-04-17T00:00:00.000Z',
  updated_at: '2024-08-02T05:00:07.000Z',
  // Object mapping data (optional)
  parent_type: 'floor', // 'floor' = locationType 2, null = locationType 1
  longitude: 114.07867,
  latitude: 22.50462,
};

/**
 * Sample device with GPS positioning (no floor plan)
 */
const sampleDeviceGPS: GasDeviceWithMapping = {
  device_id: 'GPS_SENSOR_001',
  company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
  alias: 'Outdoor Sensor',
  name: 'Gas Sensor Outdoor',
  created_at: '2024-05-01T00:00:00.000Z',
  updated_at: '2024-12-01T10:30:00.000Z',
  // No parent_type means GPS positioning (locationType = 1)
  parent_type: null,
  longitude: 114.12345,
  latitude: 22.54321,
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

    // Send single device (floor plan positioning)
    const message = JSON.stringify(sampleDevice);
    const sent = channel.sendToQueue(QUEUE_NAME, Buffer.from(message), {
      persistent: true, // Message survives broker restart
    });

    if (sent) {
      console.log(
        `\n✓ Single device message sent successfully to queue: ${QUEUE_NAME}`,
      );
      console.log(
        `Device (Floor Plan Positioning):`,
        JSON.stringify(sampleDevice, null, 2),
      );
    } else {
      console.error('✗ Failed to send message (queue might be full)');
      process.exit(1);
    }

    // Send multiple devices (array format)
    const multipleDevices: GasDeviceWithMapping[] = [
      sampleDevice,
      sampleDeviceGPS,
      {
        ...sampleDevice,
        device_id: 'DEVICE_003',
        name: 'Gas Sensor 003',
        alias: 'Space 3',
        updated_at: '2024-12-03T15:30:00.000Z',
      },
    ];

    const multipleMessage = JSON.stringify(multipleDevices);
    const sentMultiple = channel.sendToQueue(
      QUEUE_NAME,
      Buffer.from(multipleMessage),
      {
        persistent: true,
      },
    );

    if (sentMultiple) {
      console.log(
        `\n✓ Multiple devices message sent successfully (${multipleDevices.length} devices)`,
      );
      console.log('Devices sent:');
      multipleDevices.forEach((device, index) => {
        console.log(
          `  ${index + 1}. ${device.device_id} - ${device.name} (parent_type: ${device.parent_type || 'null'})`,
        );
      });
    } else {
      console.error('✗ Failed to send multiple devices message');
    }

    // Wait a bit to ensure message is sent
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the message was processed.`);
    console.log(
      `\nExpected CMP API endpoint: POST /api/v1.0.0/measurementTypes/Confined_Space/devices`,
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
