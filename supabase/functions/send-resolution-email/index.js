// =====================================================================
// Edge Function: send-resolution-email   (ADMIN ONLY)
// Body: { complaint_id }
// Sends the resolution email for an already-resolved complaint.
// The recipient is taken from the database, never from the request.
// Duplicate sends are blocked by the email_notifications unique index.
// =====================================================================
import { serveHandler, jsonResponse } from '../_shared/cors.js';
import { createAdminClient } from '../_shared/supabaseClients.js';
import { requireAdmin } from '../_shared/auth.js';
import { requireUuid } from '../_shared/validation.js';
import { sendResolutionEmail } from '../_shared/resolutionEmail.js';

Deno.serve(
  serveHandler('send-resolution-email', async (req, body) => {
    const admin = createAdminClient();
    const { user } = await requireAdmin(admin, req);
    const complaintId = requireUuid(body.complaint_id, 'Complaint ID');

    const email = await sendResolutionEmail(admin, complaintId, user.id);
    const status = email.status === 'not_eligible' ? 400 : 200;
    return jsonResponse({ email, message: email.message }, status);
  }),
);
