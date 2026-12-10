import { describe, expect, test } from "vitest"
import { Identity } from "@semaphore-protocol/core"
import { identityKey, loadIdentity, saveIdentity, type IdentityStorage } from "@/lib/identity"
import { join, membersNeeded, resolveMembership } from "@/lib/membership"

function fakeStorage(): IdentityStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

describe("identity", () => {
  test("a saved identity is restored with the same commitment", () => {
    const storage = fakeStorage()
    const identity = new Identity()
    saveIdentity(storage, "u1", identity)
    expect(loadIdentity(storage, "u1")?.commitment).toBe(identity.commitment)
  })

  test("two user ids do not share an identity", () => {
    const storage = fakeStorage()
    saveIdentity(storage, "u1", new Identity())
    expect(loadIdentity(storage, "u2")).toBeNull()
  })
})

describe("resolveMembership", () => {
  test("no row, no identity: join", () => {
    expect(resolveMembership(null, null)).toEqual({ state: "not_joined", removeLocal: false })
  })
  test("no row, leftover identity: remove it and join", () => {
    expect(resolveMembership(null, "123")).toEqual({ state: "not_joined", removeLocal: true })
  })
  test("row with the same commitment: joined", () => {
    expect(resolveMembership("123", "123")).toEqual({ state: "joined", removeLocal: false })
  })
  test("row with no identity or another one: joined elsewhere", () => {
    expect(resolveMembership("123", null)).toEqual({ state: "joined_elsewhere", removeLocal: false })
    expect(resolveMembership("123", "456")).toEqual({ state: "joined_elsewhere", removeLocal: false })
  })
})

test("membersNeeded", () => {
  expect(membersNeeded(3)).toBe(2)
  expect(membersNeeded(5)).toBe(0)
  expect(membersNeeded(9)).toBe(0)
})

describe("join", () => {
  test("stored: joined, identity kept, only the commitment is sent", async () => {
    const storage = fakeStorage()
    const sent: string[] = []
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async (c) => (sent.push(c), { kind: "stored" }),
      readOwnCommitment: async () => { throw new Error("not called") },
    })
    expect(outcome.kind).toBe("joined")
    const kept = loadIdentity(storage, "u1")
    expect(kept).not.toBeNull()
    expect(sent).toEqual([kept!.commitment.toString()])
  })

  test("saved before published", async () => {
    const storage = fakeStorage()
    let savedAtInsert = false
    await join({
      storage, userId: "u1",
      insertCommitment: async () => ((savedAtInsert = storage.data.has(identityKey("u1"))), { kind: "stored" }),
      readOwnCommitment: async () => null,
    })
    expect(savedAtInsert).toBe(true)
  })

  test("rejected: identity removed, error", async () => {
    const storage = fakeStorage()
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async () => ({ kind: "rejected", duplicateAccount: false, message: "denied" }),
      readOwnCommitment: async () => null,
    })
    expect(outcome).toEqual({ kind: "failed", message: "denied" })
    expect(storage.data.size).toBe(0)
  })

  test("rejected as a duplicate account: joined elsewhere, identity removed", async () => {
    const storage = fakeStorage()
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async () => ({ kind: "rejected", duplicateAccount: true, message: "duplicate" }),
      readOwnCommitment: async () => null,
    })
    expect(outcome).toEqual({ kind: "joined_elsewhere" })
    expect(storage.data.size).toBe(0)
  })

  test("answer lost but stored: joined, identity kept", async () => {
    const storage = fakeStorage()
    let stored: string | null = null
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async (c) => ((stored = c), { kind: "no_answer", message: "offline" }),
      readOwnCommitment: async () => stored,
    })
    expect(outcome.kind).toBe("joined")
    expect(loadIdentity(storage, "u1")?.commitment.toString()).toBe(stored)
  })

  test("answer lost and not stored: identity removed, error", async () => {
    const storage = fakeStorage()
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async () => ({ kind: "no_answer", message: "offline" }),
      readOwnCommitment: async () => null,
    })
    expect(outcome).toEqual({ kind: "failed", message: "offline" })
    expect(storage.data.size).toBe(0)
  })

  test("answer lost and the check fails too: identity kept for a retry", async () => {
    const storage = fakeStorage()
    const outcome = await join({
      storage, userId: "u1",
      insertCommitment: async () => ({ kind: "no_answer", message: "offline" }),
      readOwnCommitment: async () => { throw new Error("still offline") },
    })
    expect(outcome).toEqual({ kind: "unknown", message: "still offline" })
    expect(storage.data.size).toBe(1)
  })

  test("a saved identity is reused on retry", async () => {
    const storage = fakeStorage()
    const first = new Identity()
    saveIdentity(storage, "u1", first)
    const sent: string[] = []
    await join({
      storage, userId: "u1",
      insertCommitment: async (c) => (sent.push(c), { kind: "stored" }),
      readOwnCommitment: async () => null,
    })
    expect(sent).toEqual([first.commitment.toString()])
  })
})
