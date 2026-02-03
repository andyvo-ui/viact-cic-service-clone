import { registerAs } from '@nestjs/config';

export interface IRabbitMQRoutingKey {
  alert_created: string;
  alert_updated: string;
  device_created?: string;
  device_updated?: string;
  device_deleted?: string;
  software_created?: string;
  software_updated?: string;
  software_deleted?: string;
  alert_video_push?: string;
  alert_license_plate_push?: string;
  measurement_created: string;
}

export default registerAs('rabbitmq', () => ({
  url:
    process.env.RABBITMQ_URL ||
    `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`,
  host: process.env.RABBITMQ_HOST || 'localhost',
  port: process.env.RABBITMQ_PORT
    ? parseInt(process.env.RABBITMQ_PORT, 10)
    : 5672,
  username: process.env.RABBITMQ_USERNAME || 'guest',
  password: process.env.RABBITMQ_PASSWORD || 'guest',
  vhost: process.env.RABBITMQ_VHOST || '/',
  // Connection retry configuration
  retry: {
    maxAttempts: process.env.RABBITMQ_RETRY_MAX_ATTEMPTS
      ? parseInt(process.env.RABBITMQ_RETRY_MAX_ATTEMPTS, 10)
      : 10000,
    delay: process.env.RABBITMQ_RETRY_DELAY
      ? parseInt(process.env.RABBITMQ_RETRY_DELAY, 10)
      : 2000, // 2 seconds
    exponentialBackoff: process.env.RABBITMQ_RETRY_EXPONENTIAL === 'true',
  },
  prefix: process.env.RABBITMQ_PREFIX || 'dev', // Queue name prefix (e.g., 'local', 'dev', 'prod')
  // Channel configuration
  channel: {
    prefetch: process.env.RABBITMQ_PREFETCH
      ? parseInt(process.env.RABBITMQ_PREFETCH, 10)
      : 10,
  },
  // Queue configuration
  queue: {
    durable: process.env.RABBITMQ_QUEUE_DURABLE !== 'false', // default: true
    exclusive: process.env.RABBITMQ_QUEUE_EXCLUSIVE === 'true', // default: false
    autoDelete: process.env.RABBITMQ_QUEUE_AUTO_DELETE === 'true', // default: false
    maxRetryCount: process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT
      ? parseInt(process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT, 10)
      : 3, // Maximum number of retry attempts before moving to draft queue
    draftQueueSuffix: process.env.RABBITMQ_QUEUE_DRAFT_SUFFIX || 'draft', // Suffix for dead letter queue (e.g., 'user.create.draft')
  },
  // Exchange configuration
  exchange: {
    name: process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange', // Exchange name (e.g., 'cic.ai_camera')
    durable: process.env.RABBITMQ_EXCHANGE_DURABLE !== 'false', // default: true
    type: process.env.RABBITMQ_EXCHANGE_TYPE || 'topic', // direct, topic, fanout, headers
  },
  routingKey: {
    aiCamera: {
      alert_created:
        process.env.CIC_CAMERA_AI_ALERT_CREATED_ROUTING_KEY ||
        'ai_camera.alerts.created',
      alert_updated:
        process.env.CIC_CAMERA_AI_ALERT_UPDATED_ROUTING_KEY ||
        'ai_camera.alerts.updated',
      device_created:
        process.env.CIC_CAMERA_AI_DEVICE_CREATED_ROUTING_KEY ||
        'ai_camera.devices.created',
      device_updated:
        process.env.CIC_CAMERA_AI_DEVICE_UPDATED_ROUTING_KEY ||
        'ai_camera.devices.updated',
      device_deleted:
        process.env.CIC_CAMERA_AI_DEVICE_DELETED_ROUTING_KEY ||
        'ai_camera.devices.deleted',
      alert_video_push:
        process.env.CIC_CAMERA_AI_ALERT_VIDEO_PUSH_ROUTING_KEY ||
        'ai_camera.alert_videos.push',
      alert_license_plate_push:
        process.env.CIC_CAMERA_AI_ALERT_LICENSE_PLATE_PUSH_ROUTING_KEY ||
        'ai_camera.alert_license_plates.push',
    },
    smartGate: {
      alert_created:
        process.env.CIC_SMART_GATE_EVENT_LOG_CREATED_ROUTING_KEY ||
        'smart_gate.alerts.created',
      alert_updated:
        process.env.CIC_SMART_GATE_EVENT_LOG_UPDATED_ROUTING_KEY ||
        'smart_gate.alerts.updated',
      device_created:
        process.env.CIC_SMART_GATE_DEVICE_LOG_CREATED_ROUTING_KEY ||
        'smart_gate.devices.created',
      device_updated:
        process.env.CIC_SMART_GATE_DEVICE_LOG_UPDATED_ROUTING_KEY ||
        'smart_gate.devices.updated',
      device_deleted:
        process.env.CIC_SMART_GATE_DEVICE_LOG_DELETED_ROUTING_KEY ||
        'smart_gate.devices.deleted',
    },
    smartLock: {
      alert_created:
        process.env.CIC_SMART_LOCK_ALERT_CREATED_ROUTING_KEY ||
        'smart_lock.alerts.created',
      alert_updated:
        process.env.CIC_SMART_LOCK_ALERT_UPDATED_ROUTING_KEY ||
        'smart_lock.alerts.updated',
      device_created:
        process.env.CIC_SMART_LOCK_DEVICE_CREATED_ROUTING_KEY ||
        'smart_lock.devices.created',
      device_updated:
        process.env.CIC_SMART_LOCK_DEVICE_UPDATED_ROUTING_KEY ||
        'smart_lock.devices.updated',
      device_deleted:
        process.env.CIC_SMART_LOCK_DEVICE_DELETED_ROUTING_KEY ||
        'smart_lock.devices.deleted',
      measurement_created:
        process.env.CIC_SMART_LOCK_MEASUREMENT_CREATED_ROUTING_KEY ||
        'smart_lock.measurements.created',
    },
    smartWatch: {
      alert_created:
        process.env.CIC_SMART_WATCH_ALERT_CREATED_ROUTING_KEY ||
        'smart_watch.alerts.created',
      alert_updated:
        process.env.CIC_SMART_WATCH_ALERT_UPDATED_ROUTING_KEY ||
        'smart_watch.alerts.updated',
      device_created:
        process.env.CIC_SMART_WATCH_DEVICE_CREATED_ROUTING_KEY ||
        'smart_watch.devices.created',
      device_updated:
        process.env.CIC_SMART_WATCH_DEVICE_UPDATED_ROUTING_KEY ||
        'smart_watch.devices.updated',
      device_deleted:
        process.env.CIC_SMART_WATCH_DEVICE_DELETED_ROUTING_KEY ||
        'smart_watch.devices.deleted',
      measurement_created:
        process.env.CIC_SMART_WATCH_MEASUREMENT_CREATED_ROUTING_KEY ||
        'smart_watch.measurements.created',
    },
    scaffold: {
      device_created:
        process.env.CIC_SCAFFOLD_DEVICE_CREATED_ROUTING_KEY ||
        'scaffold.devices.created',
      device_updated:
        process.env.CIC_SCAFFOLD_DEVICE_UPDATED_ROUTING_KEY ||
        'scaffold.devices.updated',
      device_deleted:
        process.env.CIC_SCAFFOLD_DEVICE_DELETED_ROUTING_KEY ||
        'scaffold.devices.deleted',
      measurement_created:
        process.env.CIC_SCAFFOLD_MEASUREMENT_CREATED_ROUTING_KEY ||
        'scaffold.measurements.created',
    },
    mewp: {
      device_created:
        process.env.CIC_MEWP_DEVICE_CREATED_ROUTING_KEY ||
        'mewp.devices.created',
      device_updated:
        process.env.CIC_MEWP_DEVICE_UPDATED_ROUTING_KEY ||
        'mewp.devices.updated',
      device_deleted:
        process.env.CIC_MEWP_DEVICE_DELETED_ROUTING_KEY ||
        'mewp.devices.deleted',
      alert_created:
        process.env.CIC_MEWP_ALERT_CREATED_ROUTING_KEY ||
        'mewp.alerts.created',
      alert_updated:
        process.env.CIC_MEWP_ALERT_UPDATED_ROUTING_KEY ||
        'mewp.alerts.updated',
    },
    digitalizedTrackingSystem: {
      alert_created:
        process.env.CIC_DIGITALIZED_TRACKING_ALERT_CREATED_ROUTING_KEY ||
        'digitalized_tracking_system.alerts.created',
      alert_updated:
        process.env.CIC_DIGITALIZED_TRACKING_ALERT_UPDATED_ROUTING_KEY ||
        'digitalized_tracking_system.alerts.updated',
      software_created:
        process.env.CIC_DIGITALIZED_TRACKING_SOFTWARE_CREATED_ROUTING_KEY ||
        'digitalized_tracking_system.softwares.created',
      software_updated:
        process.env.CIC_DIGITALIZED_TRACKING_SOFTWARE_UPDATED_ROUTING_KEY ||
        'digitalized_tracking_system.softwares.updated',
      software_deleted:
        process.env.CIC_DIGITALIZED_TRACKING_SOFTWARE_DELETED_ROUTING_KEY ||
        'digitalized_tracking_system.softwares.deleted',
    },
    permit: {
      alert_created:
        process.env.CIC_PERMIT_ALERT_CREATED_ROUTING_KEY ||
        'permit.alerts.created',
      alert_updated:
        process.env.CIC_PERMIT_ALERT_UPDATED_ROUTING_KEY ||
        'permit.alerts.updated',
      software_created:
        process.env.CIC_PERMIT_SOFTWARE_CREATED_ROUTING_KEY ||
        'permit.softwares.created',
      software_updated:
        process.env.CIC_PERMIT_SOFTWARE_UPDATED_ROUTING_KEY ||
        'permit.softwares.updated',
      software_deleted:
        process.env.CIC_PERMIT_SOFTWARE_DELETED_ROUTING_KEY ||
        'permit.softwares.deleted',
    },
    gasSensor: {
      alert_created:
        process.env.CIC_GAS_SENSOR_ALERT_CREATED_ROUTING_KEY ||
        'gas_sensor.alerts.created',
      alert_updated:
        process.env.CIC_GAS_SENSOR_ALERT_UPDATED_ROUTING_KEY ||
        'gas_sensor.alerts.updated',
      device_created:
        process.env.CIC_GAS_SENSOR_DEVICE_CREATED_ROUTING_KEY ||
        'gas_sensor.devices.created',
      device_updated:
        process.env.CIC_GAS_SENSOR_DEVICE_UPDATED_ROUTING_KEY ||
        'gas_sensor.devices.updated',
      device_deleted:
        process.env.CIC_GAS_SENSOR_DEVICE_DELETED_ROUTING_KEY ||
        'gas_sensor.devices.deleted',
      measurement_created:
        process.env.CIC_GAS_SENSOR_MEASUREMENT_PUSH_ROUTING_KEY ||
        'gas_sensor.measurements.created',
    },
  },
}));
