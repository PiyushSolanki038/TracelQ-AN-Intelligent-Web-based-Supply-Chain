import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { api, errMsg } from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // our DB user (with role)
  const [loading, setLoading] = useState(true);

  // Returns null on success, or the reason the account cannot use the app
  async function loadProfile() {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
      return null;
    } catch (e) {
      setUser(null);
      // Signed in (e.g. with Google) but no TraceIQ workspace yet → onboarding
      if (e.response?.data?.code === 'NOT_REGISTERED') return 'NOT_REGISTERED';
      return errMsg(e);
    } finally { setLoading(false); }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setLoading(false);
      const problem = await loadProfile();
      const path = window.location.pathname;
      if (problem === 'NOT_REGISTERED') { if (!path.startsWith('/onboarding') && !path.startsWith('/auth/callback') && !path.startsWith('/reset-password')) window.location.replace('/onboarding'); return; }
      if (problem && !path.startsWith('/reset-password')) await supabase.auth.signOut();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { if (!session) setUser(null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message);
    const problem = await loadProfile();
    if (problem === 'NOT_REGISTERED') { window.location.assign('/onboarding'); return; }
    if (problem) { await supabase.auth.signOut(); throw new Error(problem); }
  }
  // Google sign-in / sign-up. Comes back to /auth/callback.
  async function loginWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) throw new Error(error.message.includes('not enabled') ? 'Google sign-in is not switched on yet.' : error.message);
  }
  async function logout() { await supabase.auth.signOut(); setUser(null); }
  const hasRole = (...roles) => user && roles.includes(user.role);

  return <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, logout, hasRole, reload: loadProfile }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
