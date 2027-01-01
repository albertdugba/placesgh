// Hashing the IP limits abuse without storing anyone's address. The hash changes
// on restart only when neither SUGGESTION_SALT nor BETTER_AUTH_SECRET is set.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { env } from '../../env';
import { clientIp } from '../../lib/client-ip';

function saltFromAuthSecret(): string | undefined {
  if (!env.BETTER_AUTH_SECRET) return undefined;
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update('client-hash-salt').digest('hex');
}

const SALT = env.SUGGESTION_SALT ?? saltFromAuthSecret() ?? randomBytes(16).toString('hex');

export function hashAddress(address: string): string {
  return createHash('sha256').update(`${SALT}:${address}`).digest('hex').slice(0, 32);
}

export const clientHash = (c: Context) => hashAddress(clientIp(c));
