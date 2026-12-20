// POST /api/phone: gives the phone number from the PHONE_NUMBER environment variable.
// This keeps it out of the page and away from simple bots. It is not a real secret.
import { createHash } from 'node:crypto';

const seen = new Map<string, number[]>();
const LIMIT = 5, WINDOW = 600;
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** How many times this visitor asked lately. Shared between servers when Upstash Redis is set up, like agent/store.py. */
async function count(who: string) {
  const { KV_REST_API_URL, KV_REST_API_TOKEN, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = process.env;
  const url = KV_REST_API_URL ?? UPSTASH_REDIS_REST_URL, token = KV_REST_API_TOKEN ?? UPSTASH_REDIS_REST_TOKEN;
  if (url && token) try {
    const res = await fetch(`${url}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify([['INCR', `tel:${who}`], ['EXPIRE', `tel:${who}`, WINDOW, 'NX']]), signal: AbortSignal.timeout(3000) });
    if (res.ok) return Number((await res.json())[0].result);
  } catch { /* count in memory instead */ }
  const now = Date.now(), hits = [...(seen.get(who) ?? []).filter((t) => now - t < WINDOW * 1000), now];
  if (seen.size > 5000) seen.clear();
  seen.set(who, hits.slice(-LIMIT - 1));
  return hits.length;
}

export async function POST(request: Request): Promise<Response> {
  // Browsers only send this header from our own pages.
  if (request.headers.get('x-portfolio') !== '1' || !['same-origin', null].includes(request.headers.get('sec-fetch-site'))) return reply({ error: 'Not allowed' }, 403);
  const number = process.env.PHONE_NUMBER?.trim().replace(/^["']|["']$/g, '');
  if (!number) return reply({ error: 'Unavailable' }, 503);
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (await count(createHash('sha256').update(number + ip).digest('hex').slice(0, 16)) > LIMIT) return reply({ error: 'Too many requests' }, 429);
  return reply({ number });
}
