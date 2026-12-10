import { createClient } from "@supabase/supabase-js"

/** A database client with the secret key. Server-side and scripts only: never import it in the browser. */
export function serverDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set")
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
