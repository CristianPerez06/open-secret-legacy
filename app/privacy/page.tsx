import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Privacy · OpenSecret" }

// TODO: the contact address shown publicly; confirm before the Vercel deploy.
const CONTACT = "contact@example.com"

export default function Privacy() {
  return (
    <main className="page prose">
      <p><Link href="/">← OpenSecret</Link></p>
      <h1>Privacy</h1>
      <p className="tagline">Last updated 10 December 2026</p>

      <h2>Signing in</h2>
      <p>
        You sign in with Google. OpenSecret keeps your account&apos;s id and your company, which is the part
        of your email address after the @. It never stores your name.
      </p>

      <h2>Joining your company</h2>
      <p>
        When you join, your browser creates a secret key and keeps it on your device. Only one public
        number made from that key is sent and stored. The key itself never leaves your browser.
      </p>

      <h2>Voting</h2>
      <p>
        A vote is stored with no account, no email, no time and no IP address. Nobody can tell who cast it,
        including whoever runs the database.
      </p>

      <h2>Who hosts the app</h2>
      <p>
        Supabase stores the data and Vercel serves the app. Their own logs, such as the time and IP address
        of a request, are outside OpenSecret&apos;s control.
      </p>

      <h2>Sharing</h2>
      <p>Nothing is shared or sold.</p>

      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
    </main>
  )
}
