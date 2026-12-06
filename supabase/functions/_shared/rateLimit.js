// Simple database-backed rate limiting (per hashed IP address).
import { HttpError } from './cors.js';
import { sha256Hex } from './validation.js';

export function getClientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  return (
    forwarded.split(',')[0].trim() ||
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

/**
 * Allows at most `limit` actions of `kind` per IP per `windowMinutes`.
 * Throws HTTP 429 when the limit is reached.
 */
export async function enforceRateLimit(admin, req, { kind, limit, windowMinutes = 60 }) {
  const ipHash = await sha256Hex(`railfood:${getClientIp(req)}`);
  const since = new Date(Date.now() - windowMinutes * 60 * 1000).toISOString();

  const { count, error } = await admin
    .from('submission_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .eq('kind', kind)
    .gte('created_at', since);

  if (error) {
    // Do not block passengers if the rate-limit table has a problem; just log it.
    console.error('[rate_limit] lookup failed', error.message);
    return;
  }
  if ((count ?? 0) >= limit) {
    throw new HttpError(429, 'Too many requests from your network. Please wait a while and try again.');
  }

  await admin.from('submission_attempts').insert({ ip_hash: ipHash, kind });

  // Occasionally clean up rows older than 2 days.
  if (Math.random() < 0.02) {
    const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    await admin.from('submission_attempts').delete().lt('created_at', old);
  }
}
