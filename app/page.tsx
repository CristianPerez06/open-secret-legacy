"use client"

import { SignedIn } from "@/components/SignedIn"
import { SignedOut } from "@/components/SignedOut"
import { useSession } from "@/lib/useSession"

export default function Home() {
  const session = useSession()
  return (
    <main className="page">
      <h1>OpenSecret</h1>
      <p className="tagline">Open to verify, secret to trace</p>
      {session === undefined ? null : session ? <SignedIn key={session.user.id} session={session} /> : <SignedOut />}
    </main>
  )
}
