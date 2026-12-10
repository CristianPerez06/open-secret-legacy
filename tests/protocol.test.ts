import { describe, expect, test } from "vitest"
import { checkVote, parseVoteRequest, scopeOf, todayIn, type Poll, type Proof } from "@/lib/protocol"

const POLL_ID = "3f2b8c1e-6d4a-4f0b-9a57-2c1d0e9b7a66"
const proof: Proof = {
  merkleTreeDepth: 10,
  merkleTreeRoot: "123",
  nullifier: "456",
  message: "4",
  scope: scopeOf(POLL_ID),
  points: ["1", "2", "3", "4", "5", "6", "7", "8"],
}
const request = { pollId: POLL_ID, groupSize: 6, proof }

describe("rules", () => {
  test("scopeOf", () => {
    expect(scopeOf(POLL_ID)).toBe("83967474447379784104921969432148540006")
  })

  test("todayIn: 02:30 UTC on 8 December is 7 December in Buenos Aires", () => {
    expect(todayIn("America/Argentina/Buenos_Aires", new Date("2026-12-08T02:30:00Z"))).toBe("2026-12-07")
  })

  test("a well-formed request is accepted without its extra fields", () => {
    const parsed = parseVoteRequest({ ...request, extra: 1, proof: { ...proof, extra: "x" } })
    expect(parsed).toEqual(request)
    expect(Object.keys(parsed!.proof).sort()).toEqual(Object.keys(proof).sort())
  })

  test.each([
    ["a nullifier with a leading zero", { ...request, proof: { ...proof, nullifier: "0456" } }],
    ["a nullifier in hexadecimal", { ...request, proof: { ...proof, nullifier: "0x1c8" } }],
    ["a numeric message", { ...request, proof: { ...proof, message: 4 } }],
    ["seven points", { ...request, proof: { ...proof, points: proof.points.slice(1) } }],
    ["a pollId that is not a UUID", { ...request, pollId: "poll-1" }],
    ["a groupSize of 2.5", { ...request, groupSize: 2.5 }],
  ])("rejects %s", (_name, body) => {
    expect(parseVoteRequest(body)).toBeNull()
  })
})

describe("checkVote", () => {
  const mood: Poll = { id: POLL_ID, kind: "mood", options: ["1", "2", "3", "4", "5"], day: "2026-12-10" }
  const good = {
    poll: mood, groupSize: 6, proof, today: "2026-12-10",
    rootOfFirst: () => "123", verify: () => true,
  }

  test("a good vote returns null", async () => {
    expect(await checkVote(good)).toBeNull()
  })

  test.each([
    ["poll_closed", { today: "2026-12-11" }],
    ["scope_mismatch", { proof: { ...proof, scope: "1" } }],
    ["invalid_option", { proof: { ...proof, message: "6" } }],
    ["group_too_small", { groupSize: 4 }],
    ["root_mismatch", { rootOfFirst: () => "999" }],
    ["root_mismatch", { rootOfFirst: () => null }],
    ["invalid_proof", { verify: () => false }],
    ["invalid_proof", { verify: () => { throw new Error("bad") } }],
  ])("%s", async (code, change) => {
    expect(await checkVote({ ...good, ...change })).toBe(code)
  })

  test("with two things wrong the earlier check wins", async () => {
    expect(await checkVote({ ...good, groupSize: 4, verify: () => false })).toBe("group_too_small")
    expect(await checkVote({ ...good, proof: { ...proof, scope: "1", message: "9" } })).toBe("scope_mismatch")
  })

  test("with no today, a mood poll of another day is not closed", async () => {
    expect(await checkVote({ ...good, today: undefined, poll: { ...mood, day: "2026-01-01" } })).toBeNull()
  })
})
