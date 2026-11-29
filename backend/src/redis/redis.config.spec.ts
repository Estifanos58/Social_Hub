import { buildRedisTlsOptions } from './redis.config';

describe('buildRedisTlsOptions', () => {
  it('returns undefined when TLS is not enabled and scheme is redis://', () => {
    expect(
      buildRedisTlsOptions({
        redisUrl: 'redis://localhost:6379',
      }),
    ).toBeUndefined();
  });

  it('sets tls.servername from rediss:// URL hostname', () => {
    expect(
      buildRedisTlsOptions({
        redisUrl:
          'rediss://default:secret@social-hub-edgy-lynx.bulrush.cloud.layerbase.dev',
      }),
    ).toEqual({
      rejectUnauthorized: true,
      servername: 'social-hub-edgy-lynx.bulrush.cloud.layerbase.dev',
    });
  });

  it('sets tls.servername when REDIS_TLS=true with redis:// scheme', () => {
    expect(
      buildRedisTlsOptions({
        redisUrl: 'redis://default:secret@redis.example.com:6379',
        redisTls: 'true',
        redisTlsRejectUnauthorized: 'false',
      }),
    ).toEqual({
      rejectUnauthorized: false,
      servername: 'redis.example.com',
    });
  });

  it('prefers explicit redisTlsServername when provided', () => {
    expect(
      buildRedisTlsOptions({
        redisUrl: 'rediss://127.0.0.1:6379',
        redisTlsServername: 'custom.redis.internal',
      }),
    ).toEqual({
      rejectUnauthorized: true,
      servername: 'custom.redis.internal',
    });
  });

  it('does not set servername when hostname is an IP literal', () => {
    expect(
      buildRedisTlsOptions({
        redisUrl: 'rediss://127.0.0.1:6379',
      }),
    ).toEqual({
      rejectUnauthorized: true,
    });
  });
});
