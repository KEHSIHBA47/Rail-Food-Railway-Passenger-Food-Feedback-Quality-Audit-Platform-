// Vendor portal operations. Row Level Security makes sure a vendor only
// sees and changes packages with THEIR vendor name, and never passenger data.
import { supabase } from '../lib/supabaseClient.js';
import { emptyToNull } from '../utils/validators.js';

// VENDOR: own packages + complaint counts (counts only, no passenger details).
export async function listMyPackages() {
  const [{ data: packages, error }, { data: counts, error: countError }] = await Promise.all([
    supabase.from('food_packages').select('*').order('created_at', { ascending: false }),
    supabase.rpc('vendor_package_complaint_counts'),
  ]);
  if (error) throw error;
  if (countError) console.warn('Could not load complaint counts', countError.message);
  const byId = Object.fromEntries((counts || []).map((c) => [c.food_package_id, c]));
  return (packages || []).map((p) => ({
    ...p,
    complaint_count: Number(byId[p.id]?.total ?? 0),
    open_count: Number(byId[p.id]?.open ?? 0),
  }));
}

// VENDOR: create a package. The vendor name always comes from the vendor's
// profile; the database re-checks it (RLS) and forces is_active = true.
export async function createMyPackage(vendorName, values) {
  const { is_active: _ignored, ...rest } = values;
  const { data, error } = await supabase
    .from('food_packages')
    .insert(emptyToNull({ ...rest, vendor_name: vendorName }))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateMyPackage(id, vendorName, values) {
  const { is_active: _a, package_token: _t, id: _id, created_at: _c, created_by: _cb, ...rest } = values;
  const { data, error } = await supabase
    .from('food_packages')
    .update(emptyToNull({ ...rest, vendor_name: vendorName }))
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ADMIN: vendor accounts
export async function listVendors() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, vendor_name, created_at, updated_at')
    .eq('role', 'vendor')
    .order('vendor_name');
  if (error) throw error;
  return data || [];
}

export async function assignVendor(email, vendorName) {
  const { data, error } = await supabase.rpc('admin_set_vendor', { p_email: email, p_vendor_name: vendorName });
  if (error) throw error;
  return data;
}

export async function removeVendor(userId) {
  const { data, error } = await supabase.rpc('admin_remove_vendor', { p_user_id: userId });
  if (error) throw error;
  return data;
}
