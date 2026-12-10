"use client"

import type { Identity } from "@semaphore-protocol/core"
import { useEffect, useState } from "react"
import { MIN_GROUP_SIZE } from "@/lib/protocol"
import type { PollRow } from "@/lib/polls"
import { castVote, loadVote, VOTE_ERROR_MESSAGES, type VoteRecord } from "@/lib/vote"
import { Results } from "./Results"

const FIRST_PROOF_KEY = "opensecret:proved-once"

export function PollCard({ poll, userId, identity, memberCount, messages, onVoted }: {
  poll: PollRow; userId: string; identity: Identity | null; memberCount: number
  messages: number[]; onVoted: () => void
}) {
  const [record, setRecord] = useState<VoteRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [firstProof, setFirstProof] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setRecord(loadVote(userId, poll.id)), [userId, poll.id])

  const vote = async (option: number) => {
    if (!identity) return
    setError(null)
    setFirstProof(!localStorage.getItem(FIRST_PROOF_KEY))
    setBusy(true)
    try {
      const outcome = await castVote(identity, userId, poll, option)
      if (outcome.ok) {
        localStorage.setItem(FIRST_PROOF_KEY, "1")
        setRecord(outcome.record)
        onVoted()
      } else setError(VOTE_ERROR_MESSAGES[outcome.error])
    } catch (e) {
      console.error(e)
      setError("Something went wrong while building your proof. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const tooSmall = memberCount < MIN_GROUP_SIZE
  const label = (i: number) => (poll.kind === "petition" ? "Sign" : poll.options[i])

  let status: React.ReactNode = null
  if (busy) status = <p className="muted">Building your proof…{firstProof && " The first vote downloads about 4 MB."}</p>
  else if (record?.option != null) status = <p><strong>You voted: {label(record.option - 1)}</strong></p>
  else if (record) status = <p><strong>You had already voted on this poll.</strong></p>

  return (
    <section className="card">
      <div className="small">{poll.kind === "mood" ? "Today's mood" : poll.kind === "petition" ? "Petition" : "Poll"}</div>
      <h2 className="question">{poll.question}</h2>
      {status}
      {identity && !record && !busy && (
        <div className="options">
          {poll.options.map((_, i) => (
            <button key={i} disabled={tooSmall} onClick={() => void vote(i + 1)}>{label(i)}</button>
          ))}
        </div>
      )}
      {identity && !record && tooSmall && <p className="small">Voting opens at {MIN_GROUP_SIZE} members.</p>}
      {error && <p className="error">{error}</p>}
      <Results poll={poll} messages={messages} memberCount={memberCount} />
    </section>
  )
}
