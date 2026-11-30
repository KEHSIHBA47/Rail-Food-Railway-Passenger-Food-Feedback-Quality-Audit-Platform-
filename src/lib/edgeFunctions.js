// Helper for calling Supabase Edge Functions with friendly error messages.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabaseClient.js';

export async function invokeEdgeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = 'The server could not complete the request. Please try again.';
    if (error instanceof FunctionsHttpError && error.context) {
      try {
        const payload = await error.context.json();
        if (payload?.error) message = payload.error;
      } catch {
        /* response was not JSON */
      }
    } else if (error.message?.includes('Failed to send a request')) {
      message = `Could not reach the "${name}" service. Make sure the Edge Function is deployed.`;
    }
    const err = new Error(message);
    err.status = error.context?.status;
    throw err;
  }
  return data;
}
