// =====================================================================
// Edge Function: retry-resolution-email   (ADMIN ONLY)
// Body: { complaint_id }
// Retries a FAILED resolution email. Refuses when:
//   * the caller is not an admin
//   * the complaint is not resolved/closed
//   * an email was already sent (or is being sent right now)
//   * there is no previous failed attempt to retry
// =====================================================================
import { serveHandler, jsonResponse, HttpError } from '../_shared/cors.js';
import { createAdminClient } from '../_shared/supabaseClients.js';
import { requireAdmin, writeAuditLog } from '../_shared/auth.js';
import { requireUuid } from '../_shared/validation.js';
import { sendResolutionEmail } from '../_shared/resolutionEmail.js';

Deno.serve(
  serveHandler('retry-resolution-email', async (req, body) => {
    const admin = createAdminClient();
    const { user } = await requireAdmin(admin, req);
    const complaintId = requireUuid(body.complaint_id, 'Complaint ID');

    const { data: complaint, error } = await admin
      .from('complaints')
      .select('id, status, complaint_reference')
      .eq('id', complaintId)
      .maybeSingle();
    if (error) throw new Error(`Complaint lookup failed: ${error.message}`);
    if (!complaint) throw new HttpError(404, 'Complaint not found.');
    if (!['resolved', 'closed'].includes(complaint.status)) {
      throw new HttpError(400, 'Only resolved complaints can have their email retried.');
    }

    const { data: notifications, error: nError } = await admin
      .from('email_notifications')
      .select('id, status, created_at')
      .eq('complaint_id', complaintId)
      .order('created_at', { ascending: false });
    if (nError) throw new Error(`Notification lookup failed: ${nError.message}`);

    if (notifications.some((n) => n.status === 'sent')) {
      throw new HttpError(409, 'The resolution email was already sent. A duplicate will not be sent.');
    }
    if (!notifications.some((n) => n.status === 'failed')) {
      throw new HttpError(400, 'There is no failed email to retry.');
    }

    await writeAuditLog(admin, {
      actorId: user.id,
      action: 'email.retry_requested',
      entityType: 'complaint',
      entityId: complaintId,
      details: { reference: complaint.complaint_reference },
    });

    const email = await sendResolutionEmail(admin, complaintId, user.id);
    return jsonResponse({ email, message: email.message });
  }),
);
