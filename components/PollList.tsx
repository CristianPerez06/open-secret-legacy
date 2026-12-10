"use client"

import type { Identity } from "@semaphore-protocol/core"
import { useCallback, useEffect, useState } from "react"
import { orderPolls, type PollRow } from "@/lib/polls"
import { supabase } from "@/lib/supabase"
import { useVotes } from "@/lib/useVotes"
import { PollCard } from "./PollCard"

/** The company's polls. `identity` is null in a read-only browser. */
export function PollList({ userId, identity, memberCount }: { userId: string; identity: Identity | null; memberCount: number }) {
  const [polls, setPolls] = useState<PollRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    const { data: today, error: rpcError } = await supabase.rpc("ensure_default_polls")
    if (rpcError) return setError(rpcError.message)
    const { data, error } = await supabase.from("polls").select("id, kind, question, options, day, created_at")
    if (error) return setError(error.message)
    setPolls(orderPolls(data as PollRow[], today as string))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const { votes, reload: reloadVotes } = useVotes(userId, polls?.map((p) => p.id) ?? [])
  const messagesOf = (pollId: string) => [...votes.values()].filter((v) => v.poll_id === pollId).map((v) => v.message)

  if (error) {
    return (
      <section className="card">
        <p className="error">Couldn&apos;t load the polls: {error}</p>
        <button onClick={() => void load()}>Try again</button>
      </section>
    )
  }
  if (!polls) return <section className="card muted">Loading polls…</section>
  return (
    <>
      {polls.map((poll) => (
        <PollCard key={poll.id} poll={poll} userId={userId} identity={identity} memberCount={memberCount}
          messages={messagesOf(poll.id)} onVoted={() => void reloadVotes()} />
      ))}
    </>
  )
}
