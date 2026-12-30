import { createClient } from '@supabase/supabase-js'
export const SUPABASE_URL = 'https://iwxtafkfgligjzrsxqjs.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_pfy6gWdpjA4eJOx0hXwpiQ_YyZQR4SZ'
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
})
export type Row = Record<string, any>
