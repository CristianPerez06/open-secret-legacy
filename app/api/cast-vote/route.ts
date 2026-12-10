// Fallback for the cast-vote Edge Function (change 02 design, "Fallback if the Edge runtime fails"):
// the same checks from protocol.ts, run on Node. Point NEXT_PUBLIC_CAST_VOTE_URL at /api/cast-vote.
import { Group, verifyProof } from "@semaphore-protocol/core"
import { buildBn128 } from "ffjavascript"
import { APP_TIMEZONE, STATUS, checkVote, parseVoteRequest, todayIn } from "@/lib/protocol"
import { serverDb } from "@/lib/server-db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// The same single-thread curve as the Edge Function, seeded once.
let curve: Promise<unknown> | null = null
function seedCurve() {
  curve ??= buildBn128(true).then((c) => ((globalThis as { curve_bn128?: unknown }).curve_bn128 ??= c))
  return curve
}

const answer = (status: number, body: unknown) => Response.json(body, { status })

export async function POST(req: Request) {
  // On the same origin a browser would send an Authorization header; a vote must carry no session.
  if (req.headers.has("authorization") || req.headers.has("apikey")) return answer(400, { error: "invalid_request" })
  const vote = parseVoteRequest(await req.json().catch(() => null))
  if (!vote) return answer(400, { error: "invalid_request" })

  await seedCurve()
  const db = serverDb()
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
      if (error || !data) { readFailed = true; return null }
      return data.length === n ? new Group(data.map((m) => BigInt(m.commitment))).root.toString() : null
    },
    verify: (proof) => verifyProof(proof as Parameters<typeof verifyProof>[0]),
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
}
