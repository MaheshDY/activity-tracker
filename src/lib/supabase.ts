import { createClient, SupabaseClient } from '@supabase/supabase-js'

let _supabase: SupabaseClient | null = null

function getSupabase(): SupabaseClient {
  if (_supabase) return _supabase
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase env vars not set')
  _supabase = createClient(url, key)
  return _supabase
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as never)[prop]
  },
})

export type Activity = {
  id: string
  user_id: string
  name: string
  frequency: 'daily' | 'weekly'
  days_of_week: number[] | null
  is_active: boolean
  created_at: string
}

export type Completion = {
  id: string
  user_id: string
  activity_id: string
  completed_date: string
  created_at: string
}
