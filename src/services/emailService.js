// Email notifications. The browser NEVER talks to EmailJS directly and never
// chooses the recipient: it only asks the secure Edge Functions to (re)send
// the resolution email for a complaint ID.
import { supabase } from '../lib/supabaseClient.js';
import { invokeEdgeFunction } from '../lib/edgeFunctions.js';
import { EDGE_FUNCTIONS } from '../utils/constants.js';

export async function sendResolutionEmail(complaintId) {
  return invokeEdgeFunction(EDGE_FUNCTIONS.SEND_RESOLUTION_EMAIL, { complaint_id: complaintId });
}

export async function retryResolutionEmail(complaintId) {
  return invokeEdgeFunction(EDGE_FUNCTIONS.RETRY_RESOLUTION_EMAIL, { complaint_id: complaintId });
}

export async function getEmailNotifications(complaintId) {
  const { data, error } = await supabase
    .from('email_notifications')
    .select('*')
    .eq('complaint_id', complaintId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Latest attempt decides what the admin sees.
export function summarizeEmailStatus(notifications = []) {
  if (!notifications.length) return { status: 'none', latest: null };
  const sent = notifications.find((n) => n.status === 'sent');
  if (sent) return { status: 'sent', latest: sent };
  const pending = notifications.find((n) => n.status === 'pending');
  if (pending) return { status: 'pending', latest: pending };
  return { status: 'failed', latest: notifications[0] };
}
