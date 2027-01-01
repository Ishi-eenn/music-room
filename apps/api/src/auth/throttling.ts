import { minutes, normalizeIp, type ThrottlerOptions } from '@nestjs/throttler';
import { normalizeEmail } from '../users/users.service.js';

const email = (req: { body?: { email?: unknown } }): string =>
  typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';

// イベント会場では大勢が同じIPを共有するため、IP単位の上限は緩くし、
// パスワードの総当たりはアカウント単位の上限で止める
export const throttlers: ThrottlerOptions[] = [
  { name: 'default', ttl: minutes(1), limit: 1000 },
  {
    name: 'account',
    ttl: minutes(15),
    limit: 5,
    skipIf: (context) => !email(context.switchToHttp().getRequest()),
    getTracker: (req) => `${email(req)}|${normalizeIp(req.ip)}`,
  },
];
