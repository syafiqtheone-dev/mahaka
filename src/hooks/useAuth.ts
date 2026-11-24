import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.ts'

export interface AuthState {
  session: Session | null
  loading: boolean
  isConfigured: boolean
}

/** Subscribes to Supabase auth state (no-op when Supabase is not configured). */
export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  return { session, loading, isConfigured: isSupabaseConfigured }
}