# Testing Guidelines

## Overview

Use Jest and NestJS testing utilities. Service tests should mock model and external dependencies.

## Service Tests

Mock model injections with Jest:

```typescript
const mockModel = {
  findByPk: jest.fn(),
  findOne: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
};

beforeEach(async () => {
  const module = await Test.createTestingModule({
    providers: [
      FeatureService,
      {
        provide: getModelToken(Feature),
        useValue: mockModel,
      },
    ],
  }).compile();
});
```

Reset mocks in `beforeEach` for isolation. Assert call counts and arguments with Jest matchers.
