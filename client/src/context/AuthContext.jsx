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
      return errMsg(e);
    } finally { setLoading(false); }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setLoading(false);
      const problem = await loadProfile();
      if (problem && !window.location.pathname.startsWith('/reset-password')) await supabase.auth.signOut();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { if (!session) setUser(null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message);
    const problem = await loadProfile();
    if (problem) { await supabase.auth.signOut(); throw new Error(problem); }
  }
  async function logout() { await supabase.auth.signOut(); setUser(null); }
  const hasRole = (...roles) => user && roles.includes(user.role);

  return <AuthContext.Provider value={{ user, loading, login, logout, hasRole, reload: loadProfile }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
