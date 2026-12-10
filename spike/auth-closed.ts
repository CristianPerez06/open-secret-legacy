// Checks that the project refuses email-and-password sign-up and anonymous sign-in,
// and that its public Auth settings say Google is the only provider.
// Run: pnpm tsx --env-file=.env.local spike/auth-closed.ts
import { createClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
const supabase = createClient(url, key, { auth: { persistSession: false } })

const settings = (await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json()) as {
  external: Record<string, boolean>
}
const enabled = Object.entries(settings.external).filter(([, on]) => on).map(([name]) => name)

// Supabase refuses some addresses (example.com, domains with no mail server) before it looks at the
// sign-up method, with email_address_invalid. That answer says nothing, so it does not count as refused.
// While the Email provider is on, a sign-up would create a real account and send a confirmation
// email, so it is only tried once the settings say Email is off.
const signUp = enabled.includes("email")
  ? { data: { user: null }, error: { code: "skipped: Email provider is on" } }
  : await supabase.auth.signUp({
      email: `opensecret.spike.${Date.now()}@gmail.com`,
      password: `spike-${crypto.randomUUID()}`,
    })
const anonymous = await supabase.auth.signInAnonymously()

const results = [
  { check: `Google is the only provider (enabled: ${enabled.join(", ")})`, ok: enabled.join() === "google" },
  {
    check: `email sign-up refused (${signUp.error?.code ?? "accepted"})`,
    ok: !!signUp.error && !signUp.data.user && !["email_address_invalid", "skipped: Email provider is on"].includes(signUp.error.code ?? ""),
  },
  {
    check: `anonymous sign-in refused (${anonymous.error?.code ?? "accepted"})`,
    ok: !!anonymous.error && !anonymous.data.user,
  },
]
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"}  ${r.check}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
