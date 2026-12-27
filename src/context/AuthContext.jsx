import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadUserData = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      setAssignments([]);
      return;
    }

    const [{ data: profileData, error: profileErr }, { data: assignData, error: assignErr }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('id, watv_id, full_name, is_active, last_login_at')
          .eq('id', userId)
          .single(),
        supabase
          .from('user_assignments')
          .select('id, role, group_id, unit_id, is_active')
          .eq('profile_id', userId)
          .eq('is_active', true),
      ]);

    if (profileErr || !profileData?.is_active) {
      await supabase.auth.signOut();
      setProfile(null);
      setAssignments([]);
      return;
    }

    setProfile(profileData);
    setAssignments(assignErr ? [] : assignData || []);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;
      setSession(initialSession);
      await loadUserData(initialSession?.user?.id);
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      await loadUserData(newSession?.user?.id);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserData]);

  const signInWithWatvId = async (watvId, passcode) => {
    const normalizedId = watvId.trim().toLowerCase();

    const { data, error } = await supabase.functions.invoke('auth-watv-login', {
      body: { watv_id: normalizedId, passcode },
    });

    if (error) {
      throw new Error(error.message || 'Unable to verify WATV ID and passcode.');
    }

    if (!data?.session) {
      throw new Error(data?.error || 'Invalid WATV ID or passcode.');
    }

    const { error: setSessionError } = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    if (setSessionError) {
      throw setSessionError;
    }

    return data;
  };

  const signOut = async () => {
    if (profile?.watv_id) {
      await supabase.rpc('log_auth_event', {
        p_action: 'LOGOUT',
        p_watv_id: profile.watv_id,
        p_status: 'success',
      });
    }
    await supabase.auth.signOut();
    setProfile(null);
    setAssignments([]);
  };

  const isAdmin = assignments.some((a) => a.role === 'admin');
  const isGroupLeader = assignments.some((a) => a.role === 'group_leader');
  const isUnitLeader = assignments.some((a) => a.role === 'unit_leader');

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        assignments,
        loading,
        isAdmin,
        isGroupLeader,
        isUnitLeader,
        signInWithWatvId,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}