import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';
import {
  buildRedisTlsOptions,
  closeRedisClientSafely,
  disconnectRedisClientSafely,
} from './redis.config';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private connectionPromise: Promise<Redis> | null = null;
  private isShuttingDown = false;
  private connectionEpoch = 0;

  constructor(private readonly configService: ConfigService) {}

  private createClient(): Redis {
    const redisUrl =
      this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    const tlsOptions = buildRedisTlsOptions({
      redisUrl,
      redisTls: this.configService.get<string>('REDIS_TLS'),
      redisTlsRejectUnauthorized: this.configService.get<string>(
        'REDIS_TLS_REJECT_UNAUTHORIZED',
      ),
      redisTlsServername: this.configService.get<string>(
        'REDIS_TLS_SERVERNAME',
      ),
    });

    const options: RedisOptions = {
      retryStrategy: (times) => {
        const delay = Math.min(times * 150, 3000);
        return delay;
      },
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    };

    if (tlsOptions) {
      options.tls = tlsOptions;
    }

    const client = new Redis(redisUrl, options);

    client.on('connect', () => {
      this.logger.log('Redis client connected successfully');
    });

    client.on('error', (err) => {
      this.logger.error(`Redis client error: ${err.message}`);
    });

    client.on('reconnecting', (delay: number) => {
      this.logger.warn(`Redis client reconnecting in ${delay}ms`);
    });

    return client;
  }

  private async initializeClient(epoch: number): Promise<Redis> {
    const client = this.createClient();
    this.client = client;

    try {
      await client.connect();
    } catch (err) {
      const error = err as Error;
      this.logger.warn(`Redis connection attempt failed: ${error.message}`);

      if (this.isShuttingDown || epoch !== this.connectionEpoch) {
        disconnectRedisClientSafely(client);
        if (this.client === client) {
          this.client = null;
        }
        throw error;
      }

      if (client.status === 'end' && this.client === client) {
        this.client = null;
      }

      throw error;
    }

    if (this.isShuttingDown || epoch !== this.connectionEpoch) {
      await closeRedisClientSafely(client);
      if (this.client === client) {
        this.client = null;
      }
      throw new Error('RedisService is shutting down');
    }

    return client;
  }

  /**
   * Lazily initializes and reuses the shared Redis client.
   * Concurrent calls during initial connection share a single connection attempt.
   */
  async getClient(): Promise<Redis> {
    if (this.isShuttingDown) {
      throw new Error('RedisService is shutting down');
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    if (this.client) {
      if (this.client.status !== 'end') {
        return this.client;
      }
      this.client = null;
    }

    const epoch = this.connectionEpoch;
    this.connectionPromise = this.initializeClient(epoch).finally(() => {
      this.connectionPromise = null;
    });

    return this.connectionPromise;
  }

  /**
   * Returns true if a Redis client has been initialized and has not ended.
   */
  hasActiveClient(): boolean {
    return this.client !== null && this.client.status !== 'end';
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    this.connectionEpoch += 1;
    const client = this.client;
    this.client = null;
    this.connectionPromise = null;

    if (client) {
      await closeRedisClientSafely(client);
    }
  }
}
