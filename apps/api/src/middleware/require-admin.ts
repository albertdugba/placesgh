import { createMiddleware } from 'hono/factory';
import { env } from '../env';
import { auth } from '../lib/auth';
import { errorBody } from '../lib/errors';

type SignedIn = { email: string; emailVerified: boolean };

export function isAdmin(user: SignedIn | undefined, adminEmails: string[]): boolean {
  return Boolean(user?.emailVerified && adminEmails.includes(user.email.toLowerCase()));
}

/** Answers 404 to everyone else, so the page doesn't announce itself. */
export const requireAdmin = () =>
  createMiddleware(async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!isAdmin(session?.user, env.ADMIN_EMAILS)) return errorBody(c, 404, 'not_found', `No route for ${c.req.method} ${c.req.path}`);

    await next();
  });
