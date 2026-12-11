import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = (() => {
  if (!url || !key || key === 'REPLACE_ME') return null
  try {
    return createClient(url, key)
  } catch {
    return null
  }
})()
