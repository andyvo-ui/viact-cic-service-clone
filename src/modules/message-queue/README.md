# Message Queue Module

Module độc lập cho message queue, cho phép dễ dàng thay thế giữa các implementation khác nhau (RabbitMQ, Kafka, etc.)

## Kiến trúc

```
message-queue/
├── message-queue.module.ts          # Wrapper module (đóng gói implementation)
├── rabbitmq/                        # RabbitMQ implementation
│   ├── rabbitmq.module.ts
│   ├── rabbitmq-connection.service.ts
│   └── rabbitmq.service.ts
└── kafka/                           # Kafka implementation (future)
    ├── kafka.module.ts
    ├── kafka-connection.service.ts
    └── kafka.service.ts
```

**Lưu ý**: `MessageQueueModule` đóng gói implementation cụ thể (hiện tại là `RabbitMQModule`). Các module khác chỉ cần import `MessageQueueModule`, không cần biết về implementation bên trong.

## Interface

Tất cả implementations phải implement các interface sau:

- `IMessageQueueService`: Interface cho publish/subscribe operations
- `IMessageQueueConnectionService`: Interface cho connection management

Xem `src/common/interfaces/message-queue.interface.ts` để biết chi tiết.

## Sử dụng

### Trong `app.module.ts`:

```typescript
import { MessageQueueModule } from './modules/message-queue/message-queue.module';

@Module({
  imports: [
    MessageQueueModule.forRoot(), // Đóng gói RabbitMQModule bên trong
    // ... other modules
  ],
})
export class AppModule {}
```

### Trong các module khác (ví dụ: `users.module.ts`):

```typescript
import { MessageQueueModule } from '../message-queue/message-queue.module';

@Module({
  imports: [
    SequelizeModule.forFeature([User]),
    MessageQueueModule.forRoot(),
    // ... other modules
  ],
})
export class UsersModule {}
```

### Trong service của bạn:

```typescript
import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import type { IMessageQueueService } from '../../common/interfaces/message-queue.interface';

@Injectable()
export class MyService implements OnModuleInit {
  constructor(
    @Inject('IMessageQueueService')
    private readonly messageQueue: IMessageQueueService,
  ) {}

  async onModuleInit() {
    // Subscribe to queue khi module khởi động
    const queueName = this.messageQueue.getQueueName('my.queue');
    await this.messageQueue.subscribe(
      {
        queue: queueName,
        exchange: 'my.exchange',
        routingKey: 'my.routing.key',
        enableRetry: true,
        maxRetryCount: 3,
        draftQueueSuffix: 'draft',
      },
      async (message) => {
        const content = JSON.parse(message.content.toString());
        // Process message
        // Message sẽ được ack tự động sau khi handler hoàn thành
      },
    );
  }

  async publishMessage() {
    const queueName = this.messageQueue.getQueueName('my.queue');
    await this.messageQueue.publish(
      { data: 'message' },
      {
        queue: queueName, // Hoặc có thể dùng exchange + routingKey
        // exchange: 'my.exchange',
        // routingKey: 'my.routing.key',
      },
    );
  }
}
```

### Queue Naming

Module hỗ trợ tự động tạo queue name với prefix từ environment variable:

```typescript
// Environment: RABBITMQ_QUEUE_PREFIX=local
const queueName = this.messageQueue.getQueueName('user.create');
// Result: 'local.user.create'
```

### Retry và Draft Queue

Khi subscribe, bạn có thể bật retry mechanism với draft queue:

```typescript
await this.messageQueue.subscribe(
  {
    queue: 'my.queue',
    enableRetry: true, // Bật retry
    maxRetryCount: 3, // Số lần retry tối đa
    draftQueueSuffix: 'draft', // Queue name cho failed messages: 'my.queue.draft'
  },
  async (message) => {
    // Handler logic
  },
);
```

Nếu message fail sau `maxRetryCount` lần, nó sẽ được chuyển vào draft queue để xử lý thủ công.

## Thay thế Implementation

Khi muốn thay RabbitMQ bằng Kafka (hoặc implementation khác):

1. Tạo Kafka implementation trong `kafka/` folder
2. Implement `IMessageQueueService` và `IMessageQueueConnectionService`
3. Tạo `KafkaModule.forRoot()`
4. **Chỉ cần thay đổi trong `message-queue.module.ts`**:

```typescript
// src/modules/message-queue/message-queue.module.ts
import { KafkaModule } from './kafka/kafka.module'; // Thay vì RabbitMQModule

@Global()
@Module({})
export class MessageQueueModule {
  static forRoot(): DynamicModule {
    return {
      module: MessageQueueModule,
      imports: [KafkaModule.forRoot()], // Thay đổi ở đây
      exports: ['IMessageQueueConnectionService', 'IMessageQueueService'],
    };
  }
}
```

**Lưu ý quan trọng**:

- ✅ Code sử dụng `IMessageQueueService` trong các service **KHÔNG CẦN THAY ĐỔI**
- ✅ Các module import `MessageQueueModule` **KHÔNG CẦN THAY ĐỔI**
- ✅ Chỉ cần thay đổi 1 dòng trong `message-queue.module.ts`

## Lợi ích

- ✅ **Decoupling**: Code business logic không phụ thuộc vào implementation cụ thể
- ✅ **Encapsulation**: `MessageQueueModule` đóng gói implementation, các module khác không cần biết về RabbitMQ/Kafka
- ✅ **Easy Swap**: Chỉ cần thay đổi 1 dòng trong `message-queue.module.ts` để đổi implementation
- ✅ **Type Safety**: TypeScript interfaces đảm bảo tất cả implementations đều có cùng API
- ✅ **Testability**: Dễ dàng mock `IMessageQueueService` trong tests
- ✅ **Consistent API**: Tất cả modules sử dụng cùng một interface, dễ maintain và debug

## Ví dụ thực tế

Xem `src/modules/users/users.service.ts` để xem cách sử dụng trong thực tế:

- Subscribe to queue khi module init
- Publish message khi có event (ví dụ: user update)
- Sử dụng `getQueueName()` để generate queue name với prefix
- Xử lý message với retry và draft queue
