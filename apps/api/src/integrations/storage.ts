/**
 * Object storage adapter. Local filesystem by default (zero infra); Cloudflare
 * R2 / S3 in production (EU bucket — CR-1). Recording access is always through
 * short-lived, signed URLs (FR-2.5).
 */

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { env } from '../config/env.js';
import { hmacSha256Hex, safeEqual } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';
import type { StoragePort } from './types.js';

// --- Signed-URL token (used by the local file-serving route) ----------------

export function signFileToken(key: string, expEpoch: number): string {
  return hmacSha256Hex(env.ENCRYPTION_KEY, `${key}:${expEpoch}`);
}

export function verifyFileToken(key: string, expEpoch: number, sig: string): boolean {
  if (Date.now() / 1000 > expEpoch) return false;
  return safeEqual(sig, signFileToken(key, expEpoch));
}

class LocalStorage implements StoragePort {
  readonly mode = 'mock' as const;
  constructor(private readonly baseDir: string) {}

  private path(key: string): string {
    return join(this.baseDir, key);
  }

  async put(key: string, body: Buffer): Promise<void> {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, body);
  }

  async signedUrl(key: string, expiresInSeconds: number): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = signFileToken(key, exp);
    const u = new URL(`/api/v1/files/${encodeURIComponent(key)}`, env.PUBLIC_API_URL);
    u.searchParams.set('exp', String(exp));
    u.searchParams.set('sig', sig);
    return u.toString();
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }
}

/** Cloudflare R2 via the S3-compatible API (lazy-loaded optional dependency). */
class R2Storage implements StoragePort {
  readonly mode = 'live' as const;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any;

  private async getClient() {
    if (this.client) return this.client;
    const { S3Client } = await import('@aws-sdk/client-s3');
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
    });
    return this.client;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    const client = await this.getClient();
    await client.send(
      new PutObjectCommand({ Bucket: env.R2_BUCKET!, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async signedUrl(key: string, expiresInSeconds: number): Promise<string> {
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const client = await this.getClient();
    return getSignedUrl(client, new GetObjectCommand({ Bucket: env.R2_BUCKET!, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  async delete(key: string): Promise<void> {
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    const client = await this.getClient();
    await client.send(new DeleteObjectCommand({ Bucket: env.R2_BUCKET!, Key: key }));
  }
}

/** Local adapter instance is exported so the file route can read bytes back. */
export const localStorage = new LocalStorage(env.STORAGE_LOCAL_DIR);

export function buildStorage(): StoragePort {
  if (env.STORAGE_DRIVER === 'r2' && env.R2_ACCESS_KEY_ID) {
    logger.info('storage: Cloudflare R2 (live)');
    return new R2Storage();
  }
  logger.info({ dir: env.STORAGE_LOCAL_DIR }, 'storage: local filesystem (dev)');
  return localStorage;
}
