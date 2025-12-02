#!/usr/bin/env ts-node

import * as amqp from 'amqplib';
import * as dotenv from 'dotenv';
import { SmartLockAlertEvent } from '../src/modules/smart-locks/entities/smart-lock-alert-event.interface';

dotenv.config({ path: '.env.development' });

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ||
  `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`;

const QUEUE_PREFIX = process.env.RABBITMQ_QUEUE_PREFIX || 'local';
const QUEUE_NAME = `${QUEUE_PREFIX}.cic.smart_lock.alert.push`;

// Sample alert event 1: Low battery (alarm_type: 45)
const sampleAlert1: SmartLockAlertEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb2',
  asset_id: '791410000240',
  company_code: 'ytph',
  gateway_id: null,
  alarm_type: 45, // LOW_BATTERY -> AlertType.LOW_BATTERY_POWER (1)
  datetime: '2025-11-29T08:25:36.000Z',
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 0,
  mileage: 0,
  cells: '454,12,40301,25883474',
  describe: null,
  file_index: null,
};

// Sample alert event 2: Unlock for too long (alarm_type: 42)
const sampleAlert2: SmartLockAlertEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb3',
  asset_id: '791410000240',
  company_code: 'ytph',
  gateway_id: null,
  alarm_type: 42, // UNLOCK_FOR_TOO_LONG -> AlertType.NOT_LOCKED_FOR_LONG_TIME (2)
  datetime: '2025-11-29T08:26:36.000Z',
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 0,
  mileage: 0,
  cells: '454,12,40301,25883474',
  describe: null,
  file_index: null,
};

// Sample alert event 3: Rope cut (alarm_type: 40)
const sampleAlert3: SmartLockAlertEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb4',
  asset_id: '791410000240',
  company_code: 'ytph',
  gateway_id: null,
  alarm_type: 40, // ROPE_CUT -> AlertType.LOCK_ROD_ROPE_WIRE_DAMAGED (3)
  datetime: '2025-11-29T08:27:36.000Z',
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 0,
  mileage: 0,
  cells: '454,12,40301,25883474',
  describe: null,
  file_index: null,
};

// Sample alert event 4: Back cover open (alarm_type: 46)
const sampleAlert4: SmartLockAlertEvent = {
  id: '9745541e-6a90-408b-9408-e70edad78fb5',
  asset_id: '791410000240',
  company_code: 'ytph',
  gateway_id: null,
  alarm_type: 46, // BACK_COVER_OPEN -> AlertType.OPEN_COVER_MAIN_UNIT (7)
  datetime: '2025-11-29T08:28:36.000Z',
  longitude: 114.240268,
  latitude: 22.298384,
  speed: 0,
  mileage: 0,
  cells: '454,12,40301,25883474',
  describe: null,
  file_index: null,
};

/**
 * Send message to RabbitMQ
 */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
async function sendMessage(): Promise<void> {
  // Using any type to work around amqplib type issues
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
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

    await channel.assertQueue(QUEUE_NAME, {
      durable: true,
    });

    console.log(`Queue asserted: ${QUEUE_NAME}`);

    // Send single alert (low battery)
    const message1 = JSON.stringify(sampleAlert1);
    const sent1 = channel.sendToQueue(QUEUE_NAME, Buffer.from(message1), {
      persistent: true,
    });

    if (sent1) {
      console.log(`✓ Message 1 (Low Battery) sent successfully`);
      console.log(`Message content:`, JSON.stringify(sampleAlert1, null, 2));
    } else {
      console.error('✗ Failed to send message 1 (queue might be full)');
      process.exit(1);
    }

    // Send single alert (unlock for too long)
    const message2 = JSON.stringify(sampleAlert2);
    const sent2 = channel.sendToQueue(QUEUE_NAME, Buffer.from(message2), {
      persistent: true,
    });

    if (sent2) {
      console.log(`✓ Message 2 (Unlock for too long) sent successfully`);
      console.log(`Message content:`, JSON.stringify(sampleAlert2, null, 2));
    } else {
      console.error('✗ Failed to send message 2');
      process.exit(1);
    }

    // Send multiple alerts as array
    const multipleAlerts: SmartLockAlertEvent[] = [
      sampleAlert1,
      sampleAlert2,
      sampleAlert3,
      sampleAlert4,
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
        `✓ Multiple alerts message sent successfully (${multipleAlerts.length} alerts)`,
      );
    } else {
      console.error('✗ Failed to send multiple alerts message');
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n✓ Test completed successfully!');
    console.log(`Check your service logs to see if the alerts were processed.`);
    console.log(`Expected behavior:`);
    console.log(
      `  - Alert alarm_type=45 should map to alertType=1 (Low battery power)`,
    );
    console.log(
      `  - Alert alarm_type=42 should map to alertType=2 (Not locked for a long time)`,
    );
    console.log(
      `  - Alert alarm_type=40 should map to alertType=3 (Lock rod/rope wire damaged)`,
    );
    console.log(
      `  - Alert alarm_type=46 should map to alertType=7 (Open cover of main unit)`,
    );
    console.log(`  - All alerts should have alertLevel=0 (Notification)`);
    console.log(`  - All alerts should have metadata.notifyRecipient=null`);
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

sendMessage().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
