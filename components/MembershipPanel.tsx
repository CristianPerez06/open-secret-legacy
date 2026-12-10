"use client"

import type { MembershipView } from "@/lib/useMembership"

export function MembershipPanel({ view, retry }: { view: MembershipView; retry: () => void }) {
  switch (view.phase) {
    case "checking":
    case "joining":
      return <section className="card muted">Setting up your anonymous identity…</section>
    case "error":
      return (
        <section className="card">
          <p className="error">We couldn&apos;t set up your anonymous identity: {view.message}</p>
          <button onClick={retry}>Try again</button>
        </section>
      )
    case "joined_elsewhere":
      return (
        <section className="card">
          <p>
            Your account joined from another browser. Voting is tied to that browser, so here you can see the
            polls and their results, but you can&apos;t vote.
          </p>
        </section>
      )
    case "joined":
      return (
        <section className="card muted">
          You&apos;re a member. Your secret key stays in this browser.
        </section>
      )
  }
}
