import { createClient } from '@supabase/supabase-js'

// createClient is called once at module load — env vars are available at runtime in Next.js
// (NEXT_PUBLIC_ vars are inlined by the bundler, not read from process.env at build time)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// During static analysis (no env vars), use a no-op placeholder so the module loads.
// Real calls only happen in the browser where env vars are injected by Vercel.
export const supabase = (url && key)
  ? createClient(url, key)
  : createClient('https://placeholder.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2MDAwMDAwMDAsImV4cCI6MjAwMDAwMDAwMH0.placeholder')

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

export type Profile = {
  id: string
  display_name: string
  partner_id: string | null
}
