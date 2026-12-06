// Authorization helpers for Edge Functions.
import { HttpError } from './cors.js';

export function getBearerToken(req) {
  const header = req.headers.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

// Returns the logged-in user, or null for guests / publishable keys.
export async function getOptionalUser(admin, req) {
  const token = getBearerToken(req);
  // Publishable keys start with sb_publishable_ and are not user sessions.
  if (!token || token.startsWith('sb_') || token.split('.').length !== 3) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

// Throws 401/403 unless the request comes from a logged-in administrator.
export async function requireAdmin(admin, req) {
  const user = await getOptionalUser(admin, req);
  if (!user) throw new HttpError(401, 'Please log in as an administrator.');

  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, full_name, email, role')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw new Error(`Profile lookup failed: ${error.message}`);
  if (!profile || profile.role !== 'admin') {
    throw new HttpError(403, 'You do not have administrator access.');
  }
  return { user, profile, authHeader: req.headers.get('Authorization') };
}

export async function writeAuditLog(admin, { actorId, action, entityType, entityId, details = {} }) {
  const { error } = await admin.from('audit_logs').insert({
    actor_id: actorId ?? null,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    details,
  });
  if (error) console.error('[audit_log] failed to write', action, error.message);
}
