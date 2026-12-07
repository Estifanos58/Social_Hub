import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RedisService } from './redis.service';

const mockClients: any[] = [];

jest.mock('ioredis', () => {
  const mockConstructor = jest
    .fn()
    .mockImplementation((url: string, options: any) => {
      const handlers: Record<string, Array<(...args: any[]) => void>> = {};
      const client = {
        url,
        options,
        status: 'wait' as string,
        on: jest.fn((event: string, cb: (...args: any[]) => void) => {
          handlers[event] = handlers[event] || [];
          handlers[event].push(cb);
          return client;
        }),
        emit: (event: string, ...args: any[]) => {
          (handlers[event] || []).forEach((cb) => cb(...args));
        },
        connect: jest.fn(async () => {
          client.status = 'ready';
          client.emit('connect');
        }),
        quit: jest.fn(async () => {
          client.status = 'end';
          return 'OK';
        }),
        disconnect: jest.fn(() => {
          client.status = 'end';
        }),
      };
      mockClients.push(client);
      return client;
    });

  return {
    __esModule: true,
    default: mockConstructor,
  };
});

describe('RedisService', () => {
  const MockRedis = Redis as unknown as jest.Mock;
  let configValues: Record<string, string | undefined>;
  let configService: ConfigService;

  beforeEach(() => {
    MockRedis.mockClear();
    mockClients.length = 0;
    configValues = {
      REDIS_URL: 'redis://localhost:6379',
    };
    configService = {
      get: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;
  });

  it('does not initialize or connect to Redis during NestJS module startup', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    await moduleRef.init();
    const service = moduleRef.get(RedisService);

    expect(MockRedis).not.toHaveBeenCalled();
    expect(service.hasActiveClient()).toBe(false);

    await moduleRef.close();
    expect(MockRedis).not.toHaveBeenCalled();
  });

  it('lazily initializes once and reuses the existing connection on subsequent requests', async () => {
    const service = new RedisService(configService);

    expect(MockRedis).not.toHaveBeenCalled();

    const client1 = await service.getClient();
    const client2 = await service.getClient();

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].connect).toHaveBeenCalledTimes(1);
    expect(client1).toBe(client2);
    expect(service.hasActiveClient()).toBe(true);
    expect(mockClients[0].options.lazyConnect).toBe(true);
    expect(mockClients[0].options.maxRetriesPerRequest).toBe(3);

    await service.onModuleDestroy();
    expect(mockClients[0].quit).toHaveBeenCalledTimes(1);
  });

  it('preserves TLS configuration and retryStrategy backoff', async () => {
    configValues = {
      REDIS_URL: 'rediss://default:secret@redis.example.com:6379',
      REDIS_TLS: 'true',
      REDIS_TLS_REJECT_UNAUTHORIZED: 'false',
    };
    const service = new RedisService(configService);

    await service.getClient();

    expect(MockRedis).toHaveBeenCalledWith(
      'rediss://default:secret@redis.example.com:6379',
      expect.objectContaining({
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        tls: {
          rejectUnauthorized: false,
          servername: 'redis.example.com',
        },
      }),
    );

    const retryStrategy = mockClients[0].options.retryStrategy;
    expect(retryStrategy(1)).toBe(150);
    expect(retryStrategy(30)).toBe(3000);

    await service.onModuleDestroy();
  });

  it('coalesces concurrent getClient calls into a single connection attempt', async () => {
    let resolveConnect!: () => void;
    MockRedis.mockImplementationOnce((url: string, options: any) => {
      const client = {
        url,
        options,
        status: 'wait' as string,
        on: jest.fn().mockReturnThis(),
        connect: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              client.status = 'connecting';
              resolveConnect = () => {
                client.status = 'ready';
                resolve();
              };
            }),
        ),
        quit: jest.fn(async () => {
          client.status = 'end';
          return 'OK';
        }),
        disconnect: jest.fn(() => {
          client.status = 'end';
        }),
      };
      mockClients.push(client);
      return client;
    });

    const service = new RedisService(configService);

    const pending = Promise.all([
      service.getClient(),
      service.getClient(),
      service.getClient(),
    ]);

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].connect).toHaveBeenCalledTimes(1);

    resolveConnect();
    const [c1, c2, c3] = await pending;

    expect(c1).toBe(mockClients[0]);
    expect(c2).toBe(mockClients[0]);
    expect(c3).toBe(mockClients[0]);

    await service.onModuleDestroy();
  });

  it('reuses a reconnecting client and recreates only if status becomes end', async () => {
    const service = new RedisService(configService);

    const client1 = await service.getClient();
    client1.status = 'reconnecting';

    const reused = await service.getClient();
    expect(reused).toBe(client1);
    expect(MockRedis).toHaveBeenCalledTimes(1);

    client1.status = 'end';
    const client2 = await service.getClient();
    expect(client2).not.toBe(client1);
    expect(MockRedis).toHaveBeenCalledTimes(2);

    await service.onModuleDestroy();
  });

  it('clears dead client on failed initial connection so future attempts can retry', async () => {
    MockRedis.mockImplementationOnce((url: string, options: any) => {
      const client = {
        url,
        options,
        status: 'wait' as string,
        on: jest.fn().mockReturnThis(),
        connect: jest.fn(async () => {
          client.status = 'end';
          throw new Error('ECONNREFUSED');
        }),
        quit: jest.fn(async () => 'OK'),
        disconnect: jest.fn(() => {
          client.status = 'end';
        }),
      };
      mockClients.push(client);
      return client;
    });

    const service = new RedisService(configService);

    await expect(service.getClient()).rejects.toThrow('ECONNREFUSED');
    expect(service.hasActiveClient()).toBe(false);

    const recoveredClient = await service.getClient();
    expect(MockRedis).toHaveBeenCalledTimes(2);
    expect(recoveredClient.status).toBe('ready');

    await service.onModuleDestroy();
  });

  it('safely disconnects non-ready clients and falls back when quit fails on shutdown', async () => {
    const service = new RedisService(configService);
    const client = await service.getClient();

    client.quit.mockRejectedValueOnce(new Error('Connection already closed'));
    await service.onModuleDestroy();
    expect(client.quit).toHaveBeenCalledTimes(1);
    expect(client.disconnect).toHaveBeenCalledTimes(1);
    await expect(service.getClient()).rejects.toThrow(
      'RedisService is shutting down',
    );
  });

  it('disconnects reconnecting client without calling quit on shutdown', async () => {
    const service = new RedisService(configService);
    const client = await service.getClient();
    client.status = 'reconnecting';

    await service.onModuleDestroy();
    expect(client.quit).not.toHaveBeenCalled();
    expect(client.disconnect).toHaveBeenCalledTimes(1);
  });

  it('cleans up an in-flight connection if shutdown occurs before connect resolves', async () => {
    let resolveConnect!: () => void;
    MockRedis.mockImplementationOnce((url: string, options: any) => {
      const client = {
        url,
        options,
        status: 'wait' as string,
        on: jest.fn().mockReturnThis(),
        connect: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              client.status = 'connecting';
              resolveConnect = () => {
                client.status = 'ready';
                resolve();
              };
            }),
        ),
        quit: jest.fn(async () => {
          client.status = 'end';
          return 'OK';
        }),
        disconnect: jest.fn(() => {
          client.status = 'end';
        }),
      };
      mockClients.push(client);
      return client;
    });

    const service = new RedisService(configService);
    const getClientPromise = service.getClient();

    await service.onModuleDestroy();
    expect(mockClients[0].disconnect).toHaveBeenCalledTimes(1);

    resolveConnect();
    await expect(getClientPromise).rejects.toThrow(
      'RedisService is shutting down',
    );
  });
});
