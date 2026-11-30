// Supabase clients for Edge Functions.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided
// automatically by Supabase to every deployed Edge Function.
import { createClient } from 'npm:@supabase/supabase-js@2';

function env(name) {
  return Deno.env.get(name) ?? '';
}

// Newer projects also provide SUPABASE_SECRET_KEYS as JSON: {"default":"sb_secret_..."}
function secretKeyFromJson() {
  try {
    const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}');
    return keys.default || Object.values(keys)[0] || '';
  } catch {
    return '';
  }
}

// Privileged client (bypasses RLS). ONLY used inside Edge Functions.
export function createAdminClient() {
  const url = env('SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY') || secretKeyFromJson();
  if (!url || !key) throw new Error('Supabase service configuration is missing');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
