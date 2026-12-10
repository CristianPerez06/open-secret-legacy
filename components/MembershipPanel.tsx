"use client"

import type { MembershipView } from "@/lib/useMembership"
import { PollList } from "./PollList"

export function MembershipPanel({ view, retry, userId, memberCount }: {
  view: MembershipView; retry: () => void; userId: string; memberCount: number
}) {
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
        <>
          <section className="card">
            <p>
              Your account joined from another browser. Voting is tied to that browser, so here you can see the
              polls and their results, but you can&apos;t vote.
            </p>
          </section>
          <PollList userId={userId} identity={null} memberCount={memberCount} />
        </>
      )
    case "joined":
      return <PollList userId={userId} identity={view.identity} memberCount={memberCount} />
  }
}
