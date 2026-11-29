import { isIP } from 'net';
import type { ConnectionOptions } from 'tls';

export interface RedisTlsConfig {
  redisUrl: string;
  redisTls?: string;
  redisTlsRejectUnauthorized?: string;
  redisTlsServername?: string;
}

/**
 * Builds TLS options (including SNI servername) for ioredis when TLS is enabled
 * via REDIS_TLS=true or a rediss:// URL scheme.
 */
export function buildRedisTlsOptions(
  config: RedisTlsConfig,
): ConnectionOptions | undefined {
  const isTlsExplicit = config.redisTls === 'true';
  const isRedissScheme = config.redisUrl.startsWith('rediss://');

  if (!isTlsExplicit && !isRedissScheme) {
    return undefined;
  }

  const tlsOptions: ConnectionOptions = {
    rejectUnauthorized: config.redisTlsRejectUnauthorized !== 'false',
  };

  let servername = config.redisTlsServername?.trim();
  if (!servername) {
    try {
      const parsed = new URL(config.redisUrl);
      const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
      if (hostname && !isIP(hostname)) {
        servername = hostname;
      }
    } catch {
      // Ignore malformed URLs; ioredis will handle/report connection errors
    }
  }

  if (servername) {
    tlsOptions.servername = servername;
  }

  return tlsOptions;
}
