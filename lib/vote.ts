import { Group, generateProof, type Identity } from "@semaphore-protocol/core"
import { scopeOf, TREE_DEPTH, type VoteError } from "./protocol"
import { supabase } from "./supabase"
import type { PollRow } from "./polls"

export const CAST_VOTE_URL =
  process.env.NEXT_PUBLIC_CAST_VOTE_URL || `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cast-vote`

export type VoteRecord = { option: number | null }
const voteKey = (userId: string, pollId: string) => `opensecret:vote:${userId}:${pollId}`

export function loadVote(userId: string, pollId: string): VoteRecord | null {
  try {
    const raw = localStorage.getItem(voteKey(userId, pollId))
    return raw ? (JSON.parse(raw) as VoteRecord) : null
  } catch {
    return null
  }
}

function saveVote(userId: string, pollId: string, record: VoteRecord) {
  localStorage.setItem(voteKey(userId, pollId), JSON.stringify(record))
}

export type VoteOutcome = { ok: true; record: VoteRecord } | { ok: false; error: VoteError | "network_error" }

async function proveAndSend(identity: Identity, poll: PollRow, option: number) {
  const { data, error } = await supabase.from("members").select("commitment").order("id")
  if (error || !data) return { error: "network_error" as const }
  const group = new Group(data.map((m) => BigInt(m.commitment)))
  const proof = await generateProof(identity, group, String(option), BigInt(scopeOf(poll.id)), TREE_DEPTH)
  try {
    // Not through supabase-js, which would attach the signed-in user's token.
    const response = await fetch(CAST_VOTE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pollId: poll.id, groupSize: data.length, proof }),
      credentials: "omit",
    })
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: VoteError }
    return body.ok ? { ok: true as const } : { error: body.error ?? ("server_error" as const) }
  } catch {
    return { error: "network_error" as const }
  }
}

/** Builds the proof in the browser and sends it with no session. */
export async function castVote(identity: Identity, userId: string, poll: PollRow, option: number): Promise<VoteOutcome> {
  let result = await proveAndSend(identity, poll, option)
  if ("error" in result && result.error === "root_mismatch") result = await proveAndSend(identity, poll, option)
  if ("ok" in result) {
    const record = { option }
    saveVote(userId, poll.id, record)
    return { ok: true, record }
  }
  if (result.error === "already_voted") {
    const record = { option: null }
    saveVote(userId, poll.id, record)
    return { ok: true, record }
  }
  return { ok: false, error: result.error }
}

export const VOTE_ERROR_MESSAGES: Record<VoteError | "network_error", string> = {
  invalid_request: "The vote was malformed.",
  poll_not_found: "This poll no longer exists.",
  poll_closed: "This mood check is closed. Reload for today's.",
  scope_mismatch: "The proof was made for another poll.",
  invalid_option: "That option does not exist.",
  group_too_small: "Voting opens at five members.",
  root_mismatch: "The member list changed while voting. Try again.",
  invalid_proof: "The proof did not verify.",
  already_voted: "You had already voted on this poll.",
  server_error: "Something went wrong on the server. Try again.",
  network_error: "Couldn't reach the server. Try again.",
}
