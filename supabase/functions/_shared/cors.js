// Shared CORS + JSON response helpers for all RailFood Edge Functions.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-region, accept, accept-profile, content-profile',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// An error whose message is SAFE to show to the user.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps a handler with CORS, method checking and safe error handling.
export function serveHandler(name, handler) {
  return async (req) => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }
    try {
      let body = {};
      try {
        body = await req.json();
      } catch {
        throw new HttpError(400, 'Request body must be valid JSON');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Request body must be a JSON object');
      }
      return await handler(req, body);
    } catch (err) {
      if (err instanceof HttpError) {
        console.warn(`[${name}] ${err.status}: ${err.message}`);
        return jsonResponse({ error: err.message }, err.status);
      }
      // Unexpected error: log details on the server, return a generic message.
      console.error(`[${name}] unexpected error`, err);
      return jsonResponse({ error: 'Something went wrong. Please try again later.' }, 500);
    }
  };
}
