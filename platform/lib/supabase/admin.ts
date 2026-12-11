import 'server-only'
import { createClient } from '@supabase/supabase-js'

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_CRM_SUPABASE_URL
  const key = process.env.CRM_SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('CRM webhook database configuration is missing')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
