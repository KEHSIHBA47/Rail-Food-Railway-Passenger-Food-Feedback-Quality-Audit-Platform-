// Food quality audit operations (admins only; enforced by RLS).
import { supabase } from '../lib/supabaseClient.js';
import { emptyToNull } from '../utils/validators.js';

export async function listAudits({ vendor = '', status = '', search = '' } = {}) {
  let query = supabase
    .from('quality_audits')
    .select('*, auditor:profiles!quality_audits_auditor_id_fkey ( full_name, email )')
    .order('audit_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (vendor) query = query.eq('vendor_name', vendor);
  if (status) query = query.eq('audit_status', status);
  const term = search.replace(/[,()%*]/g, ' ').trim();
  if (term) {
    query = query.or(`vendor_name.ilike.%${term}%,station_name.ilike.%${term}%,product_name.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getAudit(id) {
  const { data, error } = await supabase
    .from('quality_audits')
    .select('*, auditor:profiles!quality_audits_auditor_id_fkey ( full_name, email )')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createAudit(values) {
  const { data, error } = await supabase.from('quality_audits').insert(emptyToNull(values)).select().single();
  if (error) throw error;
  return data;
}

export async function updateAudit(id, values) {
  const { id: _id, auditor: _a, auditor_id: _ai, created_at: _c, updated_at: _u, ...rest } = values;
  const { data, error } = await supabase
    .from('quality_audits')
    .update(emptyToNull(rest))
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markCorrectiveActionCompleted(id) {
  return updateAudit(id, { audit_status: 'corrective_action_completed' });
}

// History of audits for one vendor (newest first).
export async function getVendorAuditHistory(vendorName) {
  const { data, error } = await supabase
    .from('quality_audits')
    .select('id, audit_date, station_name, product_name, hygiene_score, packaging_score, quality_score, audit_status')
    .eq('vendor_name', vendorName)
    .order('audit_date', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Complaints for packages from the same vendor (optionally same station).
export async function getRelatedComplaints(vendorName, stationName) {
  let query = supabase
    .from('complaints')
    .select('id, complaint_reference, category, rating, priority, status, created_at, food_packages!inner ( product_name, vendor_name, station_name )')
    .eq('food_packages.vendor_name', vendorName)
    .order('created_at', { ascending: false })
    .limit(100);
  if (stationName) query = query.eq('food_packages.station_name', stationName);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// Vendors with repeated complaints (>= threshold) in the last `days` days.
export async function getRepeatOffenderVendors({ threshold = 2, days = 90 } = {}) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('complaints')
    .select('category, priority, rating, food_packages!inner ( vendor_name )')
    .gte('created_at', since)
    .limit(5000);
  if (error) throw error;

  const map = new Map();
  for (const c of data || []) {
    const vendor = c.food_packages.vendor_name;
    const entry = map.get(vendor) || { vendor_name: vendor, total: 0, high_priority: 0, ratingSum: 0 };
    entry.total += 1;
    entry.ratingSum += c.rating;
    if (c.priority === 'high' || c.priority === 'critical') entry.high_priority += 1;
    map.set(vendor, entry);
  }
  return [...map.values()]
    .filter((v) => v.total >= threshold)
    .map((v) => ({ ...v, avg_rating: Math.round((v.ratingSum / v.total) * 10) / 10 }))
    .sort((a, b) => b.total - a.total);
}
