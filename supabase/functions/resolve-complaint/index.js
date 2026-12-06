// =====================================================================
// Edge Function: resolve-complaint   (ADMIN ONLY)
// Body: { complaint_id, resolution_summary, corrective_action? }
//
// 1. Verifies the caller is a logged-in administrator.
// 2. Validates input.
// 3. Calls service_resolve_complaint() (database re-checks the admin role,
//    updates status, writes status history + audit log in one transaction).
// 4. Sends the resolution email to the passenger email stored in the
//    complaint (never an address from the browser).
// 5. Duplicate clicks: an already-resolved complaint is not resolved again,
//    and an already-sent email is not sent again.
// =====================================================================
import { serveHandler, jsonResponse, HttpError } from '../_shared/cors.js';
import { createAdminClient } from '../_shared/supabaseClients.js';
import { requireAdmin } from '../_shared/auth.js';
import { cleanString, requireUuid } from '../_shared/validation.js';
import { sendResolutionEmail } from '../_shared/resolutionEmail.js';

Deno.serve(
  serveHandler('resolve-complaint', async (req, body) => {
    const admin = createAdminClient();
    const { user } = await requireAdmin(admin, req);

    const complaintId = requireUuid(body.complaint_id, 'Complaint ID');
    const resolutionSummary = cleanString(body.resolution_summary, {
      field: 'Resolution summary', min: 10, max: 2000, required: true,
    });
    const correctiveAction = cleanString(body.corrective_action, { field: 'Corrective action', max: 2000 });

    // The database function checks again that this user is an admin.
    const { data: result, error } = await admin.rpc('service_resolve_complaint', {
      p_admin_id: user.id,
      p_complaint_id: complaintId,
      p_resolution_summary: resolutionSummary,
      p_corrective_action: correctiveAction,
    });

    if (error) {
      // Messages raised by our SQL function are safe and helpful.
      const known = /not found|rejected complaint|at least 10|Only administrators/i.test(error.message);
      if (known) throw new HttpError(400, error.message);
      throw new Error(`service_resolve_complaint failed: ${error.message}`);
    }

    const email = await sendResolutionEmail(admin, complaintId, user.id);

    return jsonResponse({
      resolved: true,
      already_resolved: Boolean(result?.already_resolved),
      complaint_reference: result?.complaint_reference,
      email,
      message:
        email.status === 'failed'
          ? email.message
          : result?.already_resolved
            ? 'This complaint was already resolved.'
            : 'Complaint resolved successfully.',
    });
  }),
);
