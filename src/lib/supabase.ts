import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = (url && key)
  ? createClient(url, key)
  : createClient(
      'https://xyzcompanyxyz.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5emNvbXBhbnl4eXoiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTYwMDAwMDAwMCwiZXhwIjoyMDAwMDAwMDAwfQ.placeholder'
    )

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
