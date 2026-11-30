import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';
import * as authService from '../services/authService.js';

// Optional authentication for passengers + role-checked admin login.
// Guests can use the complaint form without ever touching this context.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  const loadProfile = useCallback(async (user) => {
    if (!user) {
      setProfile(null);
      setProfileError('');
      return null;
    }
    setProfileLoading(true);
    try {
      const p = await authService.getProfile(user.id);
      setProfile(p);
      setProfileError(p ? '' : 'No profile row exists for this account. Run supabase/all_in_one_setup.sql again.');
      return p;
    } catch (err) {
      console.error('Failed to load profile', err);
      setProfile(null);
      setProfileError(err?.message || 'Could not load your profile.');
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return undefined;
    }
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session?.user);
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      // Defer the profile query so it does not run inside the auth callback.
      setTimeout(() => loadProfile(newSession?.user), 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(
    async (credentials) => {
      const data = await authService.signIn(credentials);
      setSession(data.session);
      const p = await loadProfile(data.user);
      return { ...data, profile: p };
    },
    [loadProfile],
  );

  const signUp = useCallback((values) => authService.signUp(values), []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(() => loadProfile(session?.user), [loadProfile, session]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isAuthenticated: Boolean(session?.user),
      isAdmin: profile?.role === 'admin',
      isVendor: profile?.role === 'vendor',
      loading,
      profileLoading,
      profileError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, loading, profileLoading, profileError, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
