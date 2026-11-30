// Sends the "complaint resolved" email through the EmailJS REST API.
// Used by resolve-complaint, send-resolution-email and retry-resolution-email.
//
// Security:
//   * The recipient is ALWAYS the passenger_email stored in the complaint row.
//     No email address is ever accepted from the browser.
//   * EmailJS keys are read from Supabase Edge Function secrets.
//
// Duplicate prevention:
//   * A unique index allows only ONE 'pending' or 'sent' notification per
//     complaint. Failed attempts do not block a retry.
import { CATEGORY_LABELS } from './validation.js';
import { writeAuditLog } from './auth.js';

const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';
const NOTIFICATION_TYPE = 'complaint_resolved';
const STALE_PENDING_MS = 2 * 60 * 1000; // a 'pending' row older than 2 minutes is treated as stuck

function env(name) {
  return (Deno.env.get(name) ?? '').trim();
}

export const EMAIL_FAILED_MESSAGE =
  'Complaint resolved, but email notification failed. Please retry the notification.';

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

async function findActiveNotification(admin, complaintId) {
  const { data } = await admin
    .from('email_notifications')
    .select('id, status, created_at, sent_at')
    .eq('complaint_id', complaintId)
    .eq('notification_type', NOTIFICATION_TYPE)
    .in('status', ['pending', 'sent'])
    .maybeSingle();
  return data;
}

// Creates the 'pending' row. Returns { row } or { blocked: {status, message} }.
async function claimNotification(admin, complaint) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await admin
      .from('email_notifications')
      .insert({
        complaint_id: complaint.id,
        notification_type: NOTIFICATION_TYPE,
        recipient_email: complaint.passenger_email,
        status: 'pending',
      })
      .select()
      .single();

    if (!error) return { row: data };

    if (error.code !== '23505') throw new Error(`Could not create notification log: ${error.message}`);

    // Unique violation: a pending or sent notification already exists.
    const existing = await findActiveNotification(admin, complaint.id);
    if (!existing) continue; // it disappeared in between; try once more
    if (existing.status === 'sent') {
      return { blocked: { status: 'already_sent', message: 'The resolution email was already sent to the passenger.', sent_at: existing.sent_at } };
    }
    const age = Date.now() - new Date(existing.created_at).getTime();
    if (age < STALE_PENDING_MS) {
      return { blocked: { status: 'in_progress', message: 'The resolution email is already being sent. Please wait a moment.' } };
    }
    // Stuck pending row (for example the function crashed). Mark it failed and try again.
    await admin
      .from('email_notifications')
      .update({ status: 'failed', error_message: 'Stale pending notification (timed out).' })
      .eq('id', existing.id)
      .eq('status', 'pending');
  }
  return { blocked: { status: 'in_progress', message: 'The resolution email is already being processed.' } };
}

/**
 * Sends the resolution email for a complaint.
 * Returns { status: 'sent' | 'failed' | 'already_sent' | 'in_progress' | 'not_eligible', message, test_mode? }
 */
export async function sendResolutionEmail(admin, complaintId, actorId) {
  const { data: complaint, error } = await admin
    .from('complaints')
    .select('id, complaint_reference, passenger_name, passenger_email, category, status, resolution_summary, resolved_at, food_packages ( product_name )')
    .eq('id', complaintId)
    .maybeSingle();

  if (error) throw new Error(`Complaint lookup failed: ${error.message}`);
  if (!complaint) return { status: 'not_eligible', message: 'Complaint not found.' };
  if (!['resolved', 'closed'].includes(complaint.status)) {
    return { status: 'not_eligible', message: 'Only resolved complaints can trigger a resolution email.' };
  }

  const claim = await claimNotification(admin, complaint);
  if (claim.blocked) return claim.blocked;
  const notification = claim.row;

  const appUrl = (env('APP_URL') || 'http://localhost:5173').replace(/\/+$/, '');
  const templateParams = {
    passenger_name: complaint.passenger_name,
    passenger_email: complaint.passenger_email,
    to_email: complaint.passenger_email, // convenient alias for the EmailJS "To Email" field
    complaint_reference: complaint.complaint_reference,
    complaint_category: CATEGORY_LABELS[complaint.category] || complaint.category,
    food_product: complaint.food_packages?.product_name || 'Railway food item',
    resolution_summary: complaint.resolution_summary || 'Your complaint has been resolved.',
    resolved_at: formatDate(complaint.resolved_at || new Date().toISOString()),
    tracking_link: `${appUrl}/track?ref=${encodeURIComponent(complaint.complaint_reference)}`,
  };

  const finish = async (status, fields) => {
    await admin
      .from('email_notifications')
      .update({ status, ...fields })
      .eq('id', notification.id);
    await writeAuditLog(admin, {
      actorId,
      action: status === 'sent' ? 'email.sent' : 'email.failed',
      entityType: 'complaint',
      entityId: complaint.id,
      details: { notification_id: notification.id, reference: complaint.complaint_reference, error: fields.error_message ?? null },
    });
  };

  // ----- TEST MODE: log everything but do not really send -----
  if (env('EMAIL_TEST_MODE').toLowerCase() === 'true') {
    await finish('sent', {
      sent_at: new Date().toISOString(),
      provider_response: `[TEST MODE] Email NOT actually delivered. Template parameters: ${JSON.stringify(templateParams)}`,
      error_message: null,
    });
    console.log('[email] TEST MODE - would send', templateParams);
    return { status: 'sent', test_mode: true, message: 'Test mode: the email was logged but not actually delivered.' };
  }

  const serviceId = env('EMAILJS_SERVICE_ID');
  const templateId = env('EMAILJS_TEMPLATE_ID');
  const publicKey = env('EMAILJS_PUBLIC_KEY');
  const privateKey = env('EMAILJS_PRIVATE_KEY');

  if (!serviceId || !templateId || !publicKey) {
    await finish('failed', { error_message: 'EmailJS is not configured (missing Edge Function secrets).' });
    return { status: 'failed', message: EMAIL_FAILED_MESSAGE };
  }

  const payload = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: templateParams,
  };
  if (privateKey) payload.accessToken = privateKey;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(EMAILJS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = (await res.text()).slice(0, 1000);

    if (res.ok) {
      await finish('sent', { sent_at: new Date().toISOString(), provider_response: text || 'OK', error_message: null });
      return { status: 'sent', message: 'Resolution email sent to the passenger.' };
    }

    await finish('failed', {
      provider_response: `HTTP ${res.status}`,
      error_message: `EmailJS error (HTTP ${res.status}): ${text}`,
    });
    return { status: 'failed', message: EMAIL_FAILED_MESSAGE };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'EmailJS request timed out' : String(err?.message || err);
    await finish('failed', { error_message: reason.slice(0, 1000) });
    return { status: 'failed', message: EMAIL_FAILED_MESSAGE };
  }
}
