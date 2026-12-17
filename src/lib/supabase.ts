import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(url, key)

export type Activity = {
  id: string
  user_id: string
  name: string
  frequency: 'daily' | 'weekly'
  days_of_week: number[] | null
  is_active: boolean
  points: number
  category: string
  created_at: string
}

export type Completion = {
  id: string
  user_id: string
  activity_id: string
  completed_date: string
  created_at: string
}

export type Profile = {
  id: string
  display_name: string
  partner_id: string | null
}
