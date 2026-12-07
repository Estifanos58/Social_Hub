import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import Redis from 'ioredis';
import { redisPubSub } from './pubsub';

jest.mock('ioredis', () => {
  const mockConstructor = jest.fn().mockImplementation(() => ({
    status: 'wait',
    on: jest.fn().mockReturnThis(),
    connect: jest.fn(),
    quit: jest.fn(),
    disconnect: jest.fn(),
  }));

  return {
    __esModule: true,
    default: mockConstructor,
  };
});

describe('AppController', () => {
  let appController: AppController;
  let app: TestingModule;
  const MockRedis = Redis as unknown as jest.Mock;

  beforeEach(async () => {
    MockRedis.mockClear();
    redisPubSub.reset();
    app = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        RedisService,
        {
          provide: ConfigService,
          useValue: { get: jest.fn() },
        },
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
          },
        },
      ],
    }).compile();

    await app.init();
    appController = app.get<AppController>(AppController);
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return healthy status when DB is connected without triggering Redis connections', async () => {
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as unknown as Response;

      await appController.getHealth(mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'healthy',
          services: { database: 'ok' },
        }),
      );
      expect(MockRedis).not.toHaveBeenCalled();
      expect(app.get(RedisService).hasActiveClient()).toBe(false);
      expect(redisPubSub.hasActivePublisher()).toBe(false);
      expect(redisPubSub.hasActiveSubscriber()).toBe(false);
    });
  });
});
