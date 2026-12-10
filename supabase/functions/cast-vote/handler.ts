// The cast-vote Edge Function. Edit this file and protocol.ts, never index.ts:
// `pnpm build:cast-vote` generates index.ts from the two.
import { createClient } from "npm:@supabase/supabase-js@2"
import { Group, verifyProof } from "npm:@semaphore-protocol/core@4.14.5"
import { buildBn128 } from "npm:ffjavascript@0.3.1"
import { APP_TIMEZONE, STATUS, checkVote, parseVoteRequest, todayIn } from "./protocol.ts"

// Edge Functions have no worker threads, and the stock verifyProof starts them.
;(globalThis as any).curve_bn128 ??= await buildBn128(true)

function secretKey(): string {
  try {
    const key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default
    if (key) return key
  } catch {
    // fall through to the legacy key
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
}

const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
})

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: cors })

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return answer(400, { error: "invalid_request" })
  const vote = parseVoteRequest(await req.json().catch(() => null))
  if (!vote) return answer(400, { error: "invalid_request" })

  const { data: poll, error: pollError } = await db.from("polls")
    .select("id, domain, kind, options, day").eq("id", vote.pollId).maybeSingle()
  if (pollError) return answer(500, { error: "server_error" })
  if (!poll) return answer(404, { error: "poll_not_found" })

  let readFailed = false
  const failure = await checkVote({
    poll, groupSize: vote.groupSize, proof: vote.proof, today: todayIn(APP_TIMEZONE),
    rootOfFirst: async (n) => {
      const { data, error } = await db.from("members")
        .select("commitment").eq("domain", poll.domain).order("id").limit(n)
      if (error) { readFailed = true; return null }
      return data.length === n ? new Group(data.map((m) => BigInt(m.commitment))).root.toString() : null
    },
    verify: verifyProof,
  })
  if (readFailed) return answer(500, { error: "server_error" })
  if (failure) return answer(STATUS[failure], { error: failure })

  const { error } = await db.from("votes").insert({
    poll_id: poll.id, domain: poll.domain, nullifier: vote.proof.nullifier,
    message: Number(vote.proof.message), group_size: vote.groupSize,
    merkle_root: vote.proof.merkleTreeRoot, proof: vote.proof,
  })
  if (error?.code === "23505") return answer(409, { error: "already_voted" })
  if (error) { console.error("insert failed", error.code); return answer(500, { error: "server_error" }) }
  return answer(200, { ok: true })
})
