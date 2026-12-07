import Redis from 'ioredis';
import { LazyRedisPubSub, reviveDates } from './pubsub';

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
        publish: jest.fn(async () => 1),
        subscribe: jest.fn(
          (_channel: string, cb?: (err?: Error | null) => void) => {
            cb?.(null);
            return Promise.resolve(1);
          },
        ),
        psubscribe: jest.fn(
          (_pattern: string, cb?: (err?: Error | null) => void) => {
            cb?.(null);
            return Promise.resolve(1);
          },
        ),
        unsubscribe: jest.fn(async () => 0),
        punsubscribe: jest.fn(async () => 0),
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

describe('LazyRedisPubSub', () => {
  const MockRedis = Redis as unknown as jest.Mock;
  const originalEnv = process.env;

  beforeEach(() => {
    MockRedis.mockClear();
    mockClients.length = 0;
    process.env = {
      ...originalEnv,
      REDIS_URL: 'redis://localhost:6379',
      REDIS_TLS: 'false',
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('does not create or connect Redis clients upon instantiation', () => {
    const pubSub = new LazyRedisPubSub();

    expect(MockRedis).not.toHaveBeenCalled();
    expect(pubSub.hasActivePublisher()).toBe(false);
    expect(pubSub.hasActiveSubscriber()).toBe(false);
    expect(pubSub.getPublisher()).toBeNull();
    expect(pubSub.getSubscriber()).toBeNull();
  });

  it('initializes only the publisher client when publish is called and reuses it', async () => {
    const pubSub = new LazyRedisPubSub();

    await pubSub.publish('newMessage.room-1', { text: 'hello' });
    await pubSub.publish('newMessage.room-1', { text: 'world' });

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].connect).toHaveBeenCalledTimes(1);
    expect(mockClients[0].publish).toHaveBeenCalledTimes(2);
    expect(pubSub.hasActivePublisher()).toBe(true);
    expect(pubSub.hasActiveSubscriber()).toBe(false);
    expect(pubSub.getSubscriber()).toBeNull();

    await pubSub.close();
  });

  it('initializes only the subscriber client when subscribe is called and revives ISO dates', async () => {
    const pubSub = new LazyRedisPubSub();
    const received: any[] = [];

    const subId = await pubSub.subscribe('userDisconnect.user-1', (msg) => {
      received.push(msg);
    });

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].connect).toHaveBeenCalledTimes(1);
    expect(pubSub.hasActiveSubscriber()).toBe(true);
    expect(pubSub.hasActivePublisher()).toBe(false);
    expect(pubSub.getPublisher()).toBeNull();

    mockClients[0].emit(
      'message',
      'userDisconnect.user-1',
      JSON.stringify({
        userDisconnect: {
          userId: 'user-1',
          lastSeenAt: '2026-12-07T08:00:00.000Z',
        },
      }),
    );

    expect(received).toHaveLength(1);
    expect(received[0].userDisconnect.lastSeenAt).toBeInstanceOf(Date);

    pubSub.unsubscribe(subId);
    expect(mockClients[0].unsubscribe).toHaveBeenCalledWith(
      'userDisconnect.user-1',
    );

    await pubSub.close();
  });

  it('defers subscriber connection until asyncIterableIterator.next() is called', async () => {
    const pubSub = new LazyRedisPubSub();
    const iterator = pubSub.asyncIterableIterator('userOnline.user-1');

    expect(MockRedis).not.toHaveBeenCalled();

    const nextPromise = iterator.next();
    await new Promise((resolve) => setImmediate(resolve));

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].subscribe).toHaveBeenCalledTimes(1);

    mockClients[0].emit(
      'message',
      'userOnline.user-1',
      JSON.stringify({ userOnline: { userId: 'user-1', isOnline: true } }),
    );

    const item = await nextPromise;
    expect(item).toEqual({
      value: { userOnline: { userId: 'user-1', isOnline: true } },
      done: false,
    });

    await iterator.return();
    await pubSub.close();
  });

  it('coalesces concurrent publish and concurrent subscribe connection attempts', async () => {
    let resolvePublisherConnect!: () => void;
    let resolveSubscriberConnect!: () => void;

    const makeDeferredClient = (onCreate: (done: () => void) => void) => {
      return (url: string, options: any) => {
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
          connect: jest.fn(
            () =>
              new Promise<void>((resolve) => {
                client.status = 'connecting';
                onCreate(() => {
                  client.status = 'ready';
                  resolve();
                });
              }),
          ),
          publish: jest.fn(async () => 1),
          subscribe: jest.fn(
            (_ch: string, cb?: (err?: Error | null) => void) => {
              cb?.(null);
              return Promise.resolve(1);
            },
          ),
          unsubscribe: jest.fn(async () => 0),
          punsubscribe: jest.fn(async () => 0),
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
      };
    };

    MockRedis.mockImplementationOnce(
      makeDeferredClient((done) => {
        resolvePublisherConnect = done;
      }),
    ).mockImplementationOnce(
      makeDeferredClient((done) => {
        resolveSubscriberConnect = done;
      }),
    );

    const pubSub = new LazyRedisPubSub();

    const publishPromise = Promise.all([
      pubSub.publish('ch.1', { a: 1 }),
      pubSub.publish('ch.2', { a: 2 }),
      pubSub.publish('ch.3', { a: 3 }),
    ]);

    expect(MockRedis).toHaveBeenCalledTimes(1);
    expect(mockClients[0].connect).toHaveBeenCalledTimes(1);
    resolvePublisherConnect();
    await publishPromise;
    expect(mockClients[0].publish).toHaveBeenCalledTimes(3);

    const subPromise = Promise.all([
      pubSub.subscribe('ch.1', jest.fn()),
      pubSub.subscribe('ch.2', jest.fn()),
    ]);

    expect(MockRedis).toHaveBeenCalledTimes(2);
    expect(mockClients[1].connect).toHaveBeenCalledTimes(1);
    resolveSubscriberConnect();
    await subPromise;
    expect(mockClients[1].subscribe).toHaveBeenCalledTimes(2);

    await pubSub.close();
  });

  it('preserves TLS options and retryStrategy and reuses reconnecting clients', async () => {
    process.env.REDIS_URL = 'rediss://default:pass@pub.redis.example.com:6380';
    process.env.REDIS_TLS = 'true';

    const pubSub = new LazyRedisPubSub();
    await pubSub.publish('ch.1', { ok: true });

    expect(MockRedis).toHaveBeenCalledWith(
      'rediss://default:pass@pub.redis.example.com:6380',
      expect.objectContaining({
        lazyConnect: true,
        tls: {
          rejectUnauthorized: true,
          servername: 'pub.redis.example.com',
        },
      }),
    );

    expect(mockClients[0].options.retryStrategy(2)).toBe(200);
    expect(mockClients[0].options.retryStrategy(50)).toBe(3000);

    mockClients[0].status = 'reconnecting';
    await pubSub.publish('ch.2', { ok: true });
    expect(MockRedis).toHaveBeenCalledTimes(1);

    mockClients[0].status = 'end';
    await pubSub.publish('ch.3', { ok: true });
    expect(MockRedis).toHaveBeenCalledTimes(2);

    await pubSub.close();
  });

  it('safely handles close when uninitialized and supports reset afterwards', async () => {
    const pubSub = new LazyRedisPubSub();

    await expect(pubSub.close()).resolves.toBeUndefined();
    expect(MockRedis).not.toHaveBeenCalled();

    await expect(pubSub.publish('ch.1', { a: 1 })).rejects.toThrow(
      'RedisPubSub is shutting down',
    );

    pubSub.reset();
    await pubSub.publish('ch.1', { a: 1 });
    expect(MockRedis).toHaveBeenCalledTimes(1);

    await pubSub.close();
    expect(mockClients[0].quit).toHaveBeenCalledTimes(1);
  });

  it('reviveDates converts ISO UTC timestamps to Date instances', () => {
    expect(reviveDates('createdAt', '2026-12-07T08:00:00.000Z')).toBeInstanceOf(
      Date,
    );
    expect(reviveDates('text', 'hello')).toBe('hello');
  });
});
