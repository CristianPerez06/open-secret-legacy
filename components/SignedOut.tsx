"use client"

import Link from "next/link"
import { useState } from "react"
import { signInWithGoogle } from "@/lib/useSession"

export function SignedOut() {
  const [error, setError] = useState<string | null>(null)
  const signIn = async () => {
    setError(null)
    const { error } = await signInWithGoogle()
    if (error) setError(error.message)
  }
  return (
    <section className="card">
      <p>Anonymous votes for verified employees. Sign in with your work account to join your company.</p>
      <button className="primary" onClick={signIn}>Sign in with Google</button>
      {error && <p className="error">{error}</p>}
      <p className="small"><Link href="/privacy">Privacy</Link></p>
    </section>
  )
}
