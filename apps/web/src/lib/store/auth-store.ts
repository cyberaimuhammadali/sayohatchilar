// apps/web/src/lib/store/auth-store.ts
import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
interface Profile { id: string; username: string; avatar_url: string | null; full_name: string | null; [key: string]: unknown }

interface AuthState {
  user: User | null
  profile: Profile | null
  isLoading: boolean
  setUser: (user: User | null) => void
  setProfile: (profile: Profile | null) => void
  setLoading: (v: boolean) => void
  clear: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  setProfile: (profile) => set({ profile }),
  setLoading: (isLoading) => set({ isLoading }),
  clear: () => set({ user: null, profile: null }),
}))
