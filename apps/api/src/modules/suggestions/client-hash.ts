// Hashing the IP limits abuse without storing anyone's address. Without a
// configured salt the hash changes on restart, which only resets the limit.
import { createHash, randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { env } from '../../env';
import { clientIp } from '../../lib/client-ip';

const SALT = env.SUGGESTION_SALT ?? randomBytes(16).toString('hex');

export function hashAddress(address: string): string {
  return createHash('sha256').update(`${SALT}:${address}`).digest('hex').slice(0, 32);
}

export const clientHash = (c: Context) => hashAddress(clientIp(c));
