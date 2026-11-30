// Authentication + profile operations (Supabase Auth).
import { supabase } from '../lib/supabaseClient.js';
import { APP_URL } from '../utils/constants.js';

export async function signUp({ full_name, email, phone, password }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      // Only name/phone go in metadata. The role is ALWAYS set to 'passenger'
      // by the database trigger; it can never be chosen here.
      data: { full_name: full_name.trim(), phone: phone?.trim() || null },
      emailRedirectTo: `${APP_URL}/login`,
    },
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, vendor_name, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId, { full_name, phone }) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: full_name.trim(), phone: phone?.trim() || null })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function changePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
