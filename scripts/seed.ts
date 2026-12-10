// Adds demo members to a company and casts their votes through the vote endpoint, exactly as the
// browser does, then tries the forbidden cases. Run: pnpm seed <domain> [members=6]
import { Group, Identity, generateProof } from "@semaphore-protocol/core"
import { scopeOf, TREE_DEPTH, type Proof } from "../lib/protocol"
import { serverDb } from "../lib/server-db"

const [domain, countArg] = process.argv.slice(2)
if (!domain) {
  console.error("usage: pnpm seed <domain> [members=6]")
  process.exit(2)
}
const count = Number(countArg ?? 6)
const configured = process.env.NEXT_PUBLIC_CAST_VOTE_URL
const URL_ = process.env.SEED_CAST_VOTE_URL
  ?? (configured?.startsWith("/") ? `http://localhost:3000${configured}` : configured)
  ?? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cast-vote`

const db = serverDb()
let failures = 0

async function send(body: unknown) {
  const response = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  const json = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
  return json.ok ? "accepted" : json.error ?? `http_${response.status}`
}

function expect(label: string, actual: string, expected: string) {
  const ok = actual === expected
  if (!ok) failures++
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}: expected ${expected}, got ${actual}`)
}

// 1. New members, inserted with the secret key (no account).
const identities = Array.from({ length: count }, () => new Identity())
const { error: insertError } = await db.from("members")
  .insert(identities.map((i) => ({ domain, commitment: i.commitment.toString(), user_id: null })))
if (insertError) throw new Error(`members insert: ${insertError.message}`)
console.log(`added ${count} members to ${domain} (sending votes to ${URL_})`)

// 2. Default polls, and the company's polls and members.
const { error: rpcError } = await db.rpc("ensure_default_polls_for", { company: domain })
if (rpcError) throw new Error(`ensure_default_polls_for: ${rpcError.message}`)
const { data: polls } = await db.from("polls").select("id, kind, options, day").eq("domain", domain)
const { data: rows } = await db.from("members").select("commitment").eq("domain", domain).order("id")
const commitments = (rows ?? []).map((m) => BigInt(m.commitment))
// 3.
if (commitments.length < 5) {
  console.error(`only ${commitments.length} members: voting needs 5`)
  process.exit(1)
}
const { data: todayRow } = await db.rpc("ensure_default_polls_for", { company: domain })
const mood = polls!.find((p) => p.kind === "mood" && p.day === todayRow)!
const petition = polls!.find((p) => p.kind === "petition")!
const group = new Group(commitments)
const prove = (identity: Identity, option: number, pollId: string, g: Group = group) =>
  generateProof(identity, g, String(option), BigInt(scopeOf(pollId)), TREE_DEPTH) as Promise<Proof>

// 4. Each new member votes on the mood check; about half sign the petition.
const firstProof = { mood: null as Proof | null }
for (const [i, identity] of identities.entries()) {
  const option = (i % 5) + 1
  const proof = await prove(identity, option, mood.id)
  firstProof.mood ??= proof
  expect(`member ${i + 1} mood ${option}`, await send({ pollId: mood.id, groupSize: commitments.length, proof }), "accepted")
  if (i % 2 === 0) {
    const sign = await prove(identity, 1, petition.id)
    expect(`member ${i + 1} signs`, await send({ pollId: petition.id, groupSize: commitments.length, proof: sign }), "accepted")
  }
}

// 5. Forbidden cases, which must store nothing (6).
const countVotes = async () => (await db.from("votes").select("id", { count: "exact", head: true }).in("poll_id", [mood.id, petition.id])).count
const before = await countVotes()
const n = commitments.length
const voter = identities[0]
const stored = firstProof.mood!

expect("same proof again", await send({ pollId: mood.id, groupSize: n, proof: stored }), "already_voted")
expect("new proof, other option", await send({ pollId: mood.id, groupSize: n, proof: await prove(voter, 3, mood.id) }), "already_voted")
expect("option edited", await send({ pollId: mood.id, groupSize: n, proof: { ...stored, message: stored.message === "2" ? "3" : "2" } }), "invalid_proof")
const fake = new Group([voter.commitment, new Identity().commitment, new Identity().commitment])
const outsider = new Identity()
expect("made-up group", await send({ pollId: mood.id, groupSize: n, proof: await prove(voter, 2, mood.id, fake) }), "root_mismatch")
expect("mood proof to the petition", await send({ pollId: petition.id, groupSize: n, proof: await prove(outsider, 1, mood.id, new Group([outsider.commitment])) }), "scope_mismatch")
expect("option 7", await send({ pollId: mood.id, groupSize: n, proof: await prove(voter, 7, mood.id) }), "invalid_option")
expect("groupSize 3", await send({ pollId: mood.id, groupSize: 3, proof: await prove(voter, 2, mood.id) }), "group_too_small")
expect("nullifier with a leading zero", await send({ pollId: mood.id, groupSize: n, proof: { ...stored, nullifier: "0" + stored.nullifier } }), "invalid_request")
expect("unknown poll", await send({ pollId: crypto.randomUUID(), groupSize: n, proof: stored }), "poll_not_found")
expect("empty body", await send({}), "invalid_request")
const after = await countVotes()
expect("forbidden cases stored nothing", String(after), String(before))

console.log(failures ? `${failures} unexpected answers` : "all answers as expected")
// The proving library leaves worker threads open.
process.exit(failures ? 1 : 0)
