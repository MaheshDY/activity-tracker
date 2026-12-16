'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase, Profile } from '@/lib/supabase'

type AuthContextType = {
  user: User | null
  profile: Profile | null
  partner: Profile | null
  loading: boolean
  signOut: () => Promise<void>
  refreshProfiles: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null, profile: null, partner: null, loading: true,
  signOut: async () => {}, refreshProfiles: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfiles = async (userId: string) => {
    try {
      const { data: prof } = await supabase
        .from('profiles').select('*').eq('id', userId).single()
      setProfile(prof ?? null)
      if (prof?.partner_id) {
        const { data: part } = await supabase
          .from('profiles').select('*').eq('id', prof.partner_id).single()
        setPartner(part ?? null)
      } else {
        setPartner(null)
      }
    } catch {
      // profiles table may not exist yet — degrade gracefully
      setProfile(null)
      setPartner(null)
    }
  }

  const refreshProfiles = async () => { if (user) await loadProfiles(user.id) }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) await loadProfiles(session.user.id)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_e, session) => {
      setUser(session?.user ?? null)
      if (session?.user) await loadProfiles(session.user.id)
      else { setProfile(null); setPartner(null) }
    })
    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user, profile, partner, loading, signOut: () => supabase.auth.signOut().then(), refreshProfiles }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
