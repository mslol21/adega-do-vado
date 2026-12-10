import { AuthContext } from './useAuth';
import type { OpEmployee } from './useAuth';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isOfflineMode } from '../lib/supabase';
import type { Profile, Session, User } from '../types';

export const AuthProvider: React.FC<{ children: React.ReactNode; storeId: string }> = ({ children, storeId }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(!isOfflineMode);
  const lastFetchedProfileKey = useRef<string | null>(null);
  const [activeRole, setActiveRoleState] = useState<string>(() => {
    return localStorage.getItem(`op_sector_role_${storeId}`) || 'ADMIN';
  });

  const [opEmployee, setOpEmployee] = useState<OpEmployee | null>(() => {
    const saved = localStorage.getItem(`op_auth_employee_${storeId}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const setActiveRole = useCallback((role: string) => {
    setActiveRoleState(role);
    try {
      localStorage.setItem(`op_sector_role_${storeId}`, role);
    } catch {
      // Ignore storage quota errors
    }
  }, [storeId]);

  const loginOpEmployee = useCallback((role: string, pin: string, name?: string): boolean => {
    const cleanPin = pin.trim();
    if (!cleanPin) return false;
    const customPin = (localStorage.getItem(`op_pin_${role}_${storeId}`) || localStorage.getItem(`op_pin_${role}`) || '').trim();
    const envAdminPin = (import.meta.env.VITE_ADMIN_PASSWORD || '').trim();

    let isValid = false;
    if (customPin) {
      isValid = cleanPin === customPin;
    } else if (role === 'ADMIN' && envAdminPin) {
      isValid = cleanPin === envAdminPin;
    }

    if (isValid) {
      const empData: OpEmployee = {
        role,
        name: name || `Operador ${role}`,
        authenticated: true
      };
      setOpEmployee(empData);
      setActiveRoleState(role);
      try {
        localStorage.setItem(`op_auth_employee_${storeId}`, JSON.stringify(empData));
        localStorage.setItem(`op_sector_role_${storeId}`, role);
      } catch {
        // Ignore storage quota errors
      }
      return true;
    }

    return false;
  }, [storeId]);

  const logoutOpEmployee = useCallback(() => {
    setOpEmployee(null);
    localStorage.removeItem(`op_auth_employee_${storeId}`);
  }, [storeId]);

  useEffect(() => {
    if (isOfflineMode) return;
    let cancelled = false;
    lastFetchedProfileKey.current = null;

    const fetchProfile = async (userId: string) => {
      const profileKey = `${storeId}:${userId}`;
      if (lastFetchedProfileKey.current === profileKey) {
        if (!cancelled) setLoading(false);
        return;
      }
      lastFetchedProfileKey.current = profileKey;

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', userId)
          .eq('store_id', storeId)
          .single();

        if (cancelled) return;

        if (error && error.code !== 'PGRST116') {
          console.error('Error fetching profile:', error);
          lastFetchedProfileKey.current = null;
        }

        if (data) {
          setProfile(data as Profile);
          if (data.role) {
            setActiveRoleState(data.role);
          }
        } else {
          setProfile(null);
        }
      } catch (error) {
        if (!cancelled) {
          lastFetchedProfileKey.current = null;
          console.error('Error in fetchProfile:', error);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const fetchSession = async () => {
      setLoading(true);
      try {
        const { data: { session: nextSession }, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error) throw error;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          await fetchProfile(nextSession.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Falha ao verificar sessão:', err);
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    };

    void fetchSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event: unknown, nextSession: Session | null) => {
      if (cancelled) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        await fetchProfile(nextSession.user.id);
      } else {
        lastFetchedProfileKey.current = null;
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [storeId]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    lastFetchedProfileKey.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setOpEmployee(null);
    localStorage.removeItem(`op_auth_employee_${storeId}`);
    sessionStorage.removeItem('admin_auth');
  }, [storeId]);

  const value = useMemo(() => ({
    session,
    user,
    profile,
    loading,
    activeRole,
    setActiveRole,
    opEmployee,
    loginOpEmployee,
    logoutOpEmployee,
    signOut,
  }), [session, user, profile, loading, activeRole, setActiveRole, opEmployee, loginOpEmployee, logoutOpEmployee, signOut]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
