import { createContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { queryClient } from '../lib/query-client'

type AuthState = { session: Session | null; loading: boolean }
export const AuthContext = createContext<AuthState>({ session: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ session: null, loading: Boolean(supabase) })
  useEffect(() => {
    if (!supabase) return
    let currentUser: string | undefined
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user.id
      if (currentUser && currentUser !== nextUser) queryClient.clear()
      currentUser = nextUser
      setAuth({ session, loading: false })
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
