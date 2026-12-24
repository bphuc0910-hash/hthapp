import { WEB_BASE_URL } from '@/constants/config';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/models';
import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';

export type ToggleFavResult = 'unauthenticated' | 'added' | 'removed' | 'error';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  favoriteIds: Set<string>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  toggleFavorite: (storeId: string) => Promise<ToggleFavResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());

  const userId = session?.user?.id ?? null;
  const userEmail = session?.user?.email ?? undefined;

  const refreshProfile = useCallback(async () => {
    if (!supabase || !userId) {
      setProfile(null);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, role, is_banned')
      .eq('id', userId)
      .single();

    if (error || !data) {
      setProfile({
        id: userId,
        display_name: userEmail?.split('@')[0] || 'Thành viên',
        avatar_url: null,
        role: 'user',
        is_banned: false,
        email: userEmail,
      });
      return;
    }
    setProfile({ ...data, email: userEmail });
  }, [userId, userEmail]);

  const refreshFavorites = useCallback(async () => {
    if (!supabase || !userId) {
      setFavoriteIds(new Set());
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .select('store_id')
      .eq('user_id', userId);
    const next = new Set<string>();
    (data || []).forEach((row) => {
      if (row.store_id) next.add(String(row.store_id));
    });
    setFavoriteIds(next);
  }, [userId]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
    });

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (!supabase) return;
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setFavoriteIds(new Set());
      return;
    }
    refreshProfile();
    refreshFavorites();
  }, [userId, refreshProfile, refreshFavorites]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Chưa cấu hình Supabase.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    if (!supabase) throw new Error('Chưa cấu hình Supabase.');
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: displayName || email.split('@')[0] },
      },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Chưa cấu hình Supabase.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: WEB_BASE_URL,
    });
    if (error) throw error;
  }, []);

  const toggleFavorite = useCallback(
    async (storeId: string): Promise<ToggleFavResult> => {
      if (!supabase || !userId) return 'unauthenticated';
      const exists = favoriteIds.has(storeId);
      if (exists) {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('user_id', userId)
          .eq('store_id', storeId);
        if (error) return 'error';
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(storeId);
          return next;
        });
        return 'removed';
      } else {
        const { error } = await supabase
          .from('favorites')
          .insert({ user_id: userId, store_id: storeId });
        if (error) return 'error';
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.add(storeId);
          return next;
        });
        return 'added';
      }
    },
    [userId, favoriteIds]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        favoriteIds,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
        refreshFavorites,
        toggleFavorite,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}