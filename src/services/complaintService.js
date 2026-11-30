// Complaint operations: public submission + tracking (via Edge Function / RPC)
// and admin management (via RLS-protected queries and admin_* RPC functions).
import { supabase } from '../lib/supabaseClient.js';
import { invokeEdgeFunction } from '../lib/edgeFunctions.js';
import { EDGE_FUNCTIONS, PAGE_SIZE } from '../utils/constants.js';
import { uploadToSignedUrl } from './storageService.js';

// ---------------------------------------------------------------------
// PUBLIC: submit a complaint (guest or logged-in passenger)
// ---------------------------------------------------------------------

/**
 * Full submission flow:
 *   1. ask the Edge Function for signed upload URLs (validates token + files)
 *   2. upload each image with progress
 *   3. submit the complaint (Edge Function validates everything again)
 * onProgress(index, percent) reports per-image upload progress.
 */
export async function submitComplaint({ packageToken, values, files = [], formStartedAt, onProgress, onStage }) {
  let uploadId = null;
  let imagePaths = [];

  if (files.length > 0) {
    onStage?.('Preparing secure image upload…');
    const prepared = await invokeEdgeFunction(EDGE_FUNCTIONS.SUBMIT_COMPLAINT, {
      action: 'prepare_uploads',
      package_token: packageToken,
      files: files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
    });
    uploadId = prepared.upload_id;

    onStage?.('Uploading images…');
    for (let i = 0; i < files.length; i++) {
      await uploadToSignedUrl(prepared.uploads[i].signed_url, files[i], (pct) => onProgress?.(i, pct));
    }
    imagePaths = prepared.uploads.map((u) => u.path);
  }

  onStage?.('Submitting complaint…');
  return invokeEdgeFunction(EDGE_FUNCTIONS.SUBMIT_COMPLAINT, {
    action: 'submit',
    package_token: packageToken,
    passenger_name: values.passenger_name,
    passenger_email: values.passenger_email,
    passenger_phone: values.passenger_phone || null,
    category: values.category,
    rating: Number(values.rating),
    description: values.description,
    train_number: values.train_number || null,
    station_name: values.station_name || null,
    website: values.website || '',
    form_started_at: formStartedAt,
    upload_id: uploadId,
    image_paths: imagePaths,
  });
}

// ---------------------------------------------------------------------
// PUBLIC: track a complaint (reference + tracking token OR email)
// ---------------------------------------------------------------------
export async function trackComplaint({ reference, token, email }) {
  const { data, error } = await supabase.rpc('track_complaint', {
    p_reference: reference.trim().toUpperCase(),
    p_token: token?.trim() || null,
    p_email: email?.trim() || null,
  });
  if (error) throw error;
  return data; // null when not found / not verified
}

// ---------------------------------------------------------------------
// REGISTERED PASSENGER: own complaints (RLS: user_id = auth.uid())
// ---------------------------------------------------------------------
export async function getMyComplaints(userId) {
  const { data, error } = await supabase
    .from('complaints')
    .select('id, complaint_reference, category, rating, status, created_at, resolved_at, resolution_summary, food_packages ( product_name, vendor_name )')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// ---------------------------------------------------------------------
// ADMIN: list with search, filters, sorting and pagination
// ---------------------------------------------------------------------
const LIST_COLUMNS = `
  id, complaint_reference, passenger_name, passenger_email, passenger_phone,
  category, rating, priority, status, assigned_to, created_at, updated_at,
  food_packages!inner ( id, product_name, vendor_name, batch_number, station_name )
`;

function applyFilters(query, f = {}) {
  if (f.status) query = query.eq('status', f.status);
  if (f.category) query = query.eq('category', f.category);
  if (f.priority) query = query.eq('priority', f.priority);
  if (f.vendor) query = query.eq('food_packages.vendor_name', f.vendor);
  if (f.station) query = query.eq('food_packages.station_name', f.station);
  if (f.dateFrom) query = query.gte('created_at', `${f.dateFrom}T00:00:00`);
  if (f.dateTo) query = query.lte('created_at', `${f.dateTo}T23:59:59`);
  return query;
}

export async function listComplaints({
  page = 1,
  pageSize = PAGE_SIZE,
  search = '',
  sortBy = 'created_at',
  sortDir = 'desc',
  filters = {},
} = {}) {
  let query = supabase.from('complaints').select(LIST_COLUMNS, { count: 'exact' });
  query = applyFilters(query, filters);

  const term = search.replace(/[,()%*]/g, ' ').trim();
  if (term) {
    query = query.or(
      `complaint_reference.ilike.%${term}%,passenger_name.ilike.%${term}%,passenger_email.ilike.%${term}%`,
    );
  }

  const from = (page - 1) * pageSize;
  query = query.order(sortBy, { ascending: sortDir === 'asc' }).range(from, from + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: data || [], total: count ?? 0 };
}

// Rows used by the dashboard (aggregated in the browser from REAL data).
export async function getComplaintsForDashboard(filters = {}) {
  let query = supabase
    .from('complaints')
    .select(`id, complaint_reference, passenger_name, category, rating, priority, status, created_at,
             food_packages!inner ( product_name, vendor_name, station_name )`)
    .order('created_at', { ascending: false })
    .limit(5000);
  query = applyFilters(query, filters);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getComplaintDetails(id) {
  const { data, error } = await supabase
    .from('complaints')
    .select(`
      *,
      food_packages ( * ),
      complaint_images ( * ),
      complaint_status_history ( * ),
      complaint_notes ( * ),
      email_notifications ( * )
    `)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const byDate = (a, b) => new Date(a.created_at) - new Date(b.created_at);
  data.complaint_status_history?.sort(byDate);
  data.complaint_notes?.sort(byDate);
  data.email_notifications?.sort((a, b) => byDate(b, a));
  return data;
}

// Status / priority / assignment / corrective action (logged in history + audit_logs).
export async function updateComplaint(id, { status, priority, assigned_to, corrective_action, remarks }) {
  const { data, error } = await supabase.rpc('admin_update_complaint', {
    p_complaint_id: id,
    p_status: status ?? null,
    p_priority: priority ?? null,
    p_assigned_to: assigned_to ?? null,
    p_corrective_action: corrective_action ?? null,
    p_remarks: remarks?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function addInternalNote(id, note) {
  const { data, error } = await supabase.rpc('admin_add_complaint_note', {
    p_complaint_id: id,
    p_note: note,
  });
  if (error) throw error;
  return data;
}

// Resolve through the secure Edge Function (also sends the EmailJS email).
export async function resolveComplaint(id, { resolution_summary, corrective_action }) {
  return invokeEdgeFunction(EDGE_FUNCTIONS.RESOLVE_COMPLAINT, {
    complaint_id: id,
    resolution_summary,
    corrective_action: corrective_action || null,
  });
}

export async function getComplaintAuditLogs(id) {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, action, details, created_at, actor_id, profiles:actor_id ( full_name, email )')
    .eq('entity_type', 'complaint')
    .eq('entity_id', id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

// Lookup admin names for "changed_by" columns.
export async function getProfileNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const { data, error } = await supabase.from('profiles').select('id, full_name, email').in('id', unique);
  if (error) return {};
  return Object.fromEntries((data || []).map((p) => [p.id, p.full_name || p.email]));
}
