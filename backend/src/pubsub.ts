import { Logger } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PubSubEngine } from 'graphql-subscriptions';
import Redis, { RedisOptions } from 'ioredis';
import {
  buildRedisTlsOptions,
  closeRedisClientSafely,
  disconnectRedisClientSafely,
} from './redis/redis.config';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

export const reviveDates = (_key: unknown, value: unknown) => {
  if (typeof value === 'string' && isoDateRegex.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  return value;
};

/**
 * Lazy, concurrency-safe wrapper around Redis Pub/Sub that initializes
 * publisher and subscriber clients independently only when first required.
 */
export class LazyRedisPubSub extends PubSubEngine {
  private readonly logger = new Logger('RedisPubSub');
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private pubSub: RedisPubSub | null = null;
  private publisherConnectPromise: Promise<Redis> | null = null;
  private subscriberConnectPromise: Promise<RedisPubSub> | null = null;
  private isShuttingDown = false;
  private publisherEpoch = 0;
  private subscriberEpoch = 0;

  private createRedisClient(type: 'publisher' | 'subscriber'): Redis {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const tlsOptions = buildRedisTlsOptions({
      redisUrl,
      redisTls: process.env.REDIS_TLS,
      redisTlsRejectUnauthorized: process.env.REDIS_TLS_REJECT_UNAUTHORIZED,
      redisTlsServername: process.env.REDIS_TLS_SERVERNAME,
    });

    const options: RedisOptions = {
      retryStrategy: (times) => {
        const delay = Math.min(times * 100, 3000);
        this.logger.warn(
          `Redis (${type}) reconnecting in ${delay}ms (attempt ${times})`,
        );
        return delay;
      },
      lazyConnect: true,
    };

    if (tlsOptions) {
      options.tls = tlsOptions;
    }

    const client = new Redis(redisUrl, options);

    client.on('connect', () => {
      this.logger.log(`Redis (${type}) connected successfully`);
    });

    client.on('error', (err) => {
      this.logger.error(`Redis (${type}) error: ${err.message}`);
    });

    return client;
  }

  private async connectManagedClient(
    type: 'publisher' | 'subscriber',
    epoch: number,
    getEpoch: () => number,
    onCreate: (client: Redis) => void,
    onClear: (client: Redis) => void,
  ): Promise<Redis> {
    const client = this.createRedisClient(type);
    onCreate(client);

    try {
      await client.connect();
    } catch (err) {
      const error = err as Error;
      this.logger.error(
        `Redis (${type}) connection error: ${error.message}`,
      );

      if (this.isShuttingDown || epoch !== getEpoch()) {
        disconnectRedisClientSafely(client);
        onClear(client);
        throw error;
      }

      if (client.status === 'end') {
        onClear(client);
      }

      throw error;
    }

    if (this.isShuttingDown || epoch !== getEpoch()) {
      await closeRedisClientSafely(client);
      onClear(client);
      throw new Error('RedisPubSub is shutting down');
    }

    return client;
  }

  private async getOrCreatePublisher(): Promise<Redis> {
    if (this.isShuttingDown) {
      throw new Error('RedisPubSub is shutting down');
    }

    if (this.publisherConnectPromise) {
      return this.publisherConnectPromise;
    }

    if (this.publisher) {
      if (this.publisher.status !== 'end') {
        return this.publisher;
      }
      this.publisher = null;
    }

    const epoch = this.publisherEpoch;
    this.publisherConnectPromise = this.connectManagedClient(
      'publisher',
      epoch,
      () => this.publisherEpoch,
      (client) => {
        this.publisher = client;
      },
      (client) => {
        if (this.publisher === client) {
          this.publisher = null;
        }
      },
    ).finally(() => {
      this.publisherConnectPromise = null;
    });

    return this.publisherConnectPromise;
  }

  private async getOrCreateSubscriberPubSub(): Promise<RedisPubSub> {
    if (this.isShuttingDown) {
      throw new Error('RedisPubSub is shutting down');
    }

    if (this.subscriberConnectPromise) {
      return this.subscriberConnectPromise;
    }

    if (this.pubSub && this.subscriber) {
      if (this.subscriber.status !== 'end') {
        return this.pubSub;
      }
      this.subscriber = null;
      this.pubSub = null;
    }

    const epoch = this.subscriberEpoch;
    this.subscriberConnectPromise = (async () => {
      let createdPubSub: RedisPubSub | null = null;
      await this.connectManagedClient(
        'subscriber',
        epoch,
        () => this.subscriberEpoch,
        (client) => {
          createdPubSub = new RedisPubSub({
            publisher: {} as Redis,
            subscriber: client,
            reviver: reviveDates,
          });
          this.subscriber = client;
          this.pubSub = createdPubSub;
        },
        (client) => {
          if (this.subscriber === client) {
            this.subscriber = null;
            this.pubSub = null;
          }
        },
      );
      return createdPubSub!;
    })().finally(() => {
      this.subscriberConnectPromise = null;
    });

    return this.subscriberConnectPromise;
  }

  async publish<T>(trigger: string, payload: T): Promise<void> {
    const publisher = await this.getOrCreatePublisher();
    const serialized =
      payload instanceof Buffer ? payload : JSON.stringify(payload);
    await publisher.publish(trigger, serialized);
  }

  async subscribe<T = any>(
    trigger: string,
    onMessage: (message: T) => void,
    options: unknown = {},
  ): Promise<number> {
    const pubSub = await this.getOrCreateSubscriberPubSub();
    return pubSub.subscribe<T>(trigger, onMessage, options);
  }

  unsubscribe(subId: number): void {
    if (!this.pubSub) {
      return;
    }
    this.pubSub.unsubscribe(subId);
  }

  asyncIterableIterator<T>(
    triggers: string | readonly string[],
    _options?: unknown,
  ) {
    return super.asyncIterableIterator<T>(triggers);
  }

  asyncIterator<T>(
    triggers: string | readonly string[],
    options?: unknown,
  ) {
    return this.asyncIterableIterator<T>(triggers, options);
  }

  getPublisher(): Redis | null {
    return this.publisher;
  }

  getSubscriber(): Redis | null {
    return this.subscriber;
  }

  hasActivePublisher(): boolean {
    return this.publisher !== null && this.publisher.status !== 'end';
  }

  hasActiveSubscriber(): boolean {
    return this.subscriber !== null && this.subscriber.status !== 'end';
  }

  /**
   * Re-enables lazy initialization after a prior shutdown (used across test module lifecycles).
   */
  reset(): void {
    this.isShuttingDown = false;
  }

  async close(): Promise<void> {
    this.isShuttingDown = true;
    this.publisherEpoch += 1;
    this.subscriberEpoch += 1;

    const publisher = this.publisher;
    const subscriber = this.subscriber;

    this.publisher = null;
    this.subscriber = null;
    this.pubSub = null;
    this.publisherConnectPromise = null;
    this.subscriberConnectPromise = null;

    await Promise.all([
      publisher ? closeRedisClientSafely(publisher) : Promise.resolve(),
      subscriber ? closeRedisClientSafely(subscriber) : Promise.resolve(),
    ]);
  }
}

export const redisPubSub = new LazyRedisPubSub();
